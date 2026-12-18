package com.localp2pcall.localp2p

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest

class NetworkMonitor(
    context: Context,
    private val onChanged: (available: Boolean, transport: String) -> Unit,
) {
  private val connectivityManager =
      context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
  private var callback: ConnectivityManager.NetworkCallback? = null

  fun start() {
    if (callback != null) {
      return
    }
    val request =
        NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .addTransportType(NetworkCapabilities.TRANSPORT_CELLULAR)
            .build()

    val networkCallback =
        object : ConnectivityManager.NetworkCallback() {
          override fun onAvailable(network: Network) {
            onChanged(true, transportFor(network))
          }

          override fun onLost(network: Network) {
            onChanged(false, "none")
          }

          override fun onCapabilitiesChanged(
              network: Network,
              networkCapabilities: NetworkCapabilities,
          ) {
            onChanged(true, transportLabel(networkCapabilities))
          }
        }
    callback = networkCallback
    connectivityManager.registerNetworkCallback(request, networkCallback)

    val active = connectivityManager.activeNetwork
    if (active != null) {
      onChanged(true, transportFor(active))
    } else {
      onChanged(false, "none")
    }
  }

  fun stop() {
    val activeCallback = callback ?: return
    runCatching { connectivityManager.unregisterNetworkCallback(activeCallback) }
    callback = null
  }

  private fun transportFor(network: Network): String {
    val caps = connectivityManager.getNetworkCapabilities(network) ?: return "unknown"
    return transportLabel(caps)
  }

  private fun transportLabel(caps: NetworkCapabilities): String =
      when {
        caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
        caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
        else -> "other"
      }
}
