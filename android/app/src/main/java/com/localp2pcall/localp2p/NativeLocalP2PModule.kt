package com.localp2pcall.localp2p

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import org.json.JSONObject

class NativeLocalP2PModule(
    reactContext: ReactApplicationContext,
) : NativeLocalP2PSpec(reactContext) {

  private var deviceName: String = "Device"
  private var boundPort: Int = 0

  private val tcp =
      TcpSignalingSession(
          onMessage = { json -> emit("message", mapOf("json" to json)) },
          onPeerConnected = { address ->
            emit("peerConnected", mapOf("remoteAddress" to address))
          },
          onPeerDisconnected = { emit("peerDisconnected", emptyMap()) },
          onServerReady = { port -> emit("serverReady", mapOf("port" to port)) },
          onError = { message -> emit("error", mapOf("message" to message)) },
      )

  private val nsd =
      NsdController(
          context = reactContext,
          onRegistered = { serviceName, port ->
            emit(
                "hostRegistered",
                mapOf(
                    "serviceName" to serviceName,
                    "port" to port,
                    "host" to LocalIp.firstNonLoopbackIpv4(),
                ),
            )
          },
          onRegistrationFailed = { code ->
            emit("error", mapOf("message" to "NSD registration failed: $code"))
          },
          onHostFound = { name, host, port, serviceName ->
            emit(
                "hostFound",
                mapOf(
                    "name" to name,
                    "host" to host,
                    "port" to port,
                    "serviceName" to serviceName,
                ),
            )
          },
          onHostLost = { serviceName ->
            emit("hostLost", mapOf("serviceName" to serviceName))
          },
          onError = { message -> emit("error", mapOf("message" to message)) },
      )

  private var networkMonitor: NetworkMonitor? = null
  private val callAudio = CallAudioController(reactContext)

  override fun startHost(deviceName: String, preferredPort: Double, promise: Promise) {
    try {
      this.deviceName = deviceName
      val port = preferredPort.toInt().coerceIn(1, 65535)
      val bound = tcp.startServer(port)
      boundPort = bound
      nsd.registerService(deviceName, bound)
      val result = Arguments.createMap()
      result.putString("host", LocalIp.firstNonLoopbackIpv4())
      result.putInt("port", bound)
      result.putString("deviceName", deviceName)
      promise.resolve(result)
    } catch (error: Exception) {
      promise.reject("E_START_HOST", error.message, error)
    }
  }

  override fun stopHost(promise: Promise) {
    try {
      nsd.stopRegistration()
      tcp.stop()
      boundPort = 0
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_STOP_HOST", error.message, error)
    }
  }

  override fun acceptClient(promise: Promise) {
    try {
      val join = tcp.takePendingJoin()
      val accept =
          JSONObject()
              .put("type", "accept")
              .put("from", deviceName)
              .put("timestamp", System.currentTimeMillis())
              .toString()
      tcp.send(accept)
      emit("callAccepted", mapOf("join" to (join ?: "")))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_ACCEPT", error.message, error)
    }
  }

  override fun rejectClient(promise: Promise) {
    try {
      val reject =
          JSONObject()
              .put("type", "reject")
              .put("from", deviceName)
              .put("timestamp", System.currentTimeMillis())
              .toString()
      tcp.sendThenClosePeer(reject)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_REJECT", error.message, error)
    }
  }

  override fun startDiscovery(promise: Promise) {
    try {
      nsd.startDiscovery()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_START_DISCOVERY", error.message, error)
    }
  }

  override fun stopDiscovery(promise: Promise) {
    try {
      nsd.stopDiscovery()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_STOP_DISCOVERY", error.message, error)
    }
  }

  override fun connectToHost(
      host: String,
      port: Double,
      deviceName: String,
      promise: Promise,
  ) {
    try {
      this.deviceName = deviceName
      val join =
          JSONObject()
              .put("type", "join")
              .put("from", deviceName)
              .put("payload", JSONObject().put("deviceName", deviceName))
              .put("timestamp", System.currentTimeMillis())
              .toString()
      tcp.connect(host, port.toInt(), join)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_CONNECT", error.message, error)
    }
  }

  override fun disconnect(promise: Promise) {
    try {
      val leave =
          JSONObject()
              .put("type", "leave")
              .put("from", deviceName)
              .put("timestamp", System.currentTimeMillis())
              .toString()
      runCatching { tcp.send(leave) }
      tcp.closePeer()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_DISCONNECT", error.message, error)
    }
  }

  override fun sendMessage(json: String, promise: Promise) {
    try {
      tcp.send(json)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_SEND", error.message, error)
    }
  }

  override fun getLocalIpAddress(promise: Promise) {
    promise.resolve(LocalIp.firstNonLoopbackIpv4())
  }

  override fun startNetworkMonitor(promise: Promise) {
    try {
      if (networkMonitor == null) {
        networkMonitor =
            NetworkMonitor(reactApplicationContext) { available, transport ->
              emit(
                  "networkChanged",
                  mapOf("available" to available, "transport" to transport),
              )
            }
      }
      networkMonitor?.start()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_NET_MONITOR", error.message, error)
    }
  }

  override fun stopNetworkMonitor(promise: Promise) {
    try {
      networkMonitor?.stop()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_NET_MONITOR", error.message, error)
    }
  }

  override fun startCallForegroundService(peerName: String, promise: Promise) {
    try {
      CallForegroundService.start(reactApplicationContext, peerName)
      callAudio.startForCall(speakerOn = true)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_CALL_SERVICE_START", error.message, error)
    }
  }

  override fun stopCallForegroundService(promise: Promise) {
    try {
      CallForegroundService.stop(reactApplicationContext)
      callAudio.stop()
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_CALL_SERVICE_STOP", error.message, error)
    }
  }

  override fun setSpeakerphoneOn(enabled: Boolean, promise: Promise) {
    try {
      callAudio.setSpeakerphoneOn(enabled)
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("E_SPEAKER", error.message, error)
    }
  }

  override fun addListener(eventName: String) = Unit

  override fun removeListeners(count: Double) = Unit

  override fun invalidate() {
    nsd.shutdown()
    tcp.shutdown()
    networkMonitor?.stop()
    networkMonitor = null
    runCatching { CallForegroundService.stop(reactApplicationContext) }
    callAudio.stop()
    super.invalidate()
  }

  private fun emit(event: String, payload: Map<String, Any?>) {
    val map: WritableMap = Arguments.createMap()
    map.putString("event", event)
    for ((key, value) in payload) {
      when (value) {
        null -> map.putNull(key)
        is String -> map.putString(key, value)
        is Int -> map.putInt(key, value)
        is Double -> map.putDouble(key, value)
        is Boolean -> map.putBoolean(key, value)
        is Long -> map.putDouble(key, value.toDouble())
        else -> map.putString(key, value.toString())
      }
    }
    reactApplicationContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(EVENT_NAME, map)
  }

  companion object {
    const val NAME = NativeLocalP2PSpec.NAME
    const val EVENT_NAME = "LocalP2PEvent"
  }
}
