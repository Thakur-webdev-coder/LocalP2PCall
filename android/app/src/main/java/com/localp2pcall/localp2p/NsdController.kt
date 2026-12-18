package com.localp2pcall.localp2p

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import java.util.ArrayDeque
import java.util.concurrent.atomic.AtomicBoolean

class NsdController(
    context: Context,
    private val onRegistered: (serviceName: String, port: Int) -> Unit,
    private val onRegistrationFailed: (errorCode: Int) -> Unit,
    private val onHostFound: (name: String, host: String, port: Int, serviceName: String) -> Unit,
    private val onHostLost: (serviceName: String) -> Unit,
    private val onError: (message: String) -> Unit,
) {
  companion object {
    const val SERVICE_TYPE = "_localp2pcall._tcp."
  }

  private val appContext = context.applicationContext
  private val nsdManager = appContext.getSystemService(Context.NSD_SERVICE) as NsdManager
  private val mainHandler = Handler(Looper.getMainLooper())
  private val wifiManager =
      appContext.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
  private var multicastLock: WifiManager.MulticastLock? = null

  private var registrationListener: NsdManager.RegistrationListener? = null
  private var discoveryListener: NsdManager.DiscoveryListener? = null

  private val resolveQueue = ArrayDeque<NsdServiceInfo>()
  private val resolving = AtomicBoolean(false)

  fun acquireMulticastLock() {
    if (multicastLock?.isHeld == true) {
      return
    }
    val lock = wifiManager.createMulticastLock("LocalP2PCallNsd")
    lock.setReferenceCounted(false)
    lock.acquire()
    multicastLock = lock
  }

  fun releaseMulticastLock() {
    multicastLock?.let { lock ->
      if (lock.isHeld) {
        lock.release()
      }
    }
    multicastLock = null
  }

  fun registerService(deviceName: String, port: Int) {
    stopRegistration()
    acquireMulticastLock()

    val serviceInfo =
        NsdServiceInfo().apply {
          serviceName = deviceName
          serviceType = SERVICE_TYPE
          setPort(port)
        }

    val listener =
        object : NsdManager.RegistrationListener {
          override fun onServiceRegistered(info: NsdServiceInfo) {
            onRegistered(info.serviceName, port)
          }

          override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
            onRegistrationFailed(errorCode)
          }

          override fun onServiceUnregistered(serviceInfo: NsdServiceInfo) = Unit

          override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
            onError("NSD unregistration failed: $errorCode")
          }
        }
    registrationListener = listener
    nsdManager.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  fun stopRegistration() {
    val listener = registrationListener ?: return
    runCatching { nsdManager.unregisterService(listener) }
    registrationListener = null
  }

  fun startDiscovery() {
    stopDiscovery()
    acquireMulticastLock()

    val listener =
        object : NsdManager.DiscoveryListener {
          override fun onDiscoveryStarted(serviceType: String) = Unit

          override fun onDiscoveryStopped(serviceType: String) = Unit

          override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
            onError("NSD discovery start failed: $errorCode")
          }

          override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {
            onError("NSD discovery stop failed: $errorCode")
          }

          override fun onServiceFound(serviceInfo: NsdServiceInfo) {
            if (serviceInfo.serviceType.contains("localp2pcall")) {
              enqueueResolve(serviceInfo)
            }
          }

          override fun onServiceLost(serviceInfo: NsdServiceInfo) {
            onHostLost(serviceInfo.serviceName)
          }
        }
    discoveryListener = listener
    nsdManager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
  }

  fun stopDiscovery() {
    val listener = discoveryListener
    if (listener != null) {
      runCatching { nsdManager.stopServiceDiscovery(listener) }
    }
    discoveryListener = null
    resolveQueue.clear()
    resolving.set(false)
  }

  fun shutdown() {
    stopDiscovery()
    stopRegistration()
    releaseMulticastLock()
  }

  private fun enqueueResolve(serviceInfo: NsdServiceInfo) {
    mainHandler.post {
      resolveQueue.addLast(serviceInfo)
      pumpResolveQueue()
    }
  }

  private fun pumpResolveQueue() {
    if (!resolving.compareAndSet(false, true)) {
      return
    }
    val next = resolveQueue.pollFirst()
    if (next == null) {
      resolving.set(false)
      return
    }

    val listener =
        object : NsdManager.ResolveListener {
          override fun onResolveFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
            onError("NSD resolve failed for ${serviceInfo.serviceName}: $errorCode")
            resolving.set(false)
            pumpResolveQueue()
          }

          override fun onServiceResolved(resolved: NsdServiceInfo) {
            val host = resolved.host?.hostAddress
            if (host != null && resolved.port > 0) {
              onHostFound(resolved.serviceName, host, resolved.port, resolved.serviceName)
            }
            resolving.set(false)
            pumpResolveQueue()
          }
        }
    nsdManager.resolveService(next, listener)
  }
}
