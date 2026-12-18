package com.localp2pcall.localp2p

import java.net.Inet4Address
import java.net.NetworkInterface

object LocalIp {
  fun firstNonLoopbackIpv4(): String {
    val interfaces = NetworkInterface.getNetworkInterfaces() ?: return "0.0.0.0"
    for (networkInterface in interfaces) {
      if (!networkInterface.isUp || networkInterface.isLoopback) {
        continue
      }
      val addresses = networkInterface.inetAddresses
      while (addresses.hasMoreElements()) {
        val address = addresses.nextElement()
        if (address is Inet4Address && !address.isLoopbackAddress) {
          return address.hostAddress ?: continue
        }
      }
    }
    return "0.0.0.0"
  }
}
