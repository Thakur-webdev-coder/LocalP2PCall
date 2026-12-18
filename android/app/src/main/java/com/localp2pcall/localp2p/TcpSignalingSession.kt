package com.localp2pcall.localp2p

import java.io.BufferedReader
import java.io.BufferedWriter
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.nio.charset.StandardCharsets
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/**
 * Newline-delimited JSON TCP signaling for one host socket and one active peer.
 */
class TcpSignalingSession(
    private val onMessage: (json: String) -> Unit,
    private val onPeerConnected: (remoteAddress: String) -> Unit,
    private val onPeerDisconnected: () -> Unit,
    private val onServerReady: (port: Int) -> Unit,
    private val onError: (message: String) -> Unit,
) {
  private val executor = Executors.newCachedThreadPool()
  private val peerLock = Any()
  private val running = AtomicBoolean(false)
  private val hasActivePeer = AtomicBoolean(false)
  private val serverSocketRef = AtomicReference<ServerSocket?>(null)
  private val clientSocketRef = AtomicReference<Socket?>(null)
  private val writerRef = AtomicReference<BufferedWriter?>(null)

  @Volatile private var pendingJoinJson: String? = null
  @Volatile private var awaitingDecision = false

  fun startServer(preferredPort: Int): Int {
    stop()
    running.set(true)
    val server =
        try {
          ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(preferredPort))
          }
        } catch (_: Exception) {
          // Port in use — bind an ephemeral port.
          ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(0))
          }
        }
    serverSocketRef.set(server)
    val boundPort = server.localPort
    onServerReady(boundPort)

    executor.execute {
      while (running.get()) {
        try {
          val socket = server.accept()
          handleIncomingSocket(socket)
        } catch (error: Exception) {
          if (!running.get()) {
            break
          }
          val serverStillOpen = serverSocketRef.get()?.isClosed == false
          if (!serverStillOpen) {
            onError("TCP accept failed")
            break
          }
          // A rejected peer often RSTs. accept() throws once; keep listening.
          onError("TCP accept retry: ${error.message ?: "interrupted"}")
        }
      }
    }
    return boundPort
  }

  fun connect(host: String, port: Int, initialMessage: String? = null) {
    stopClientOnly()
    running.set(true)
    executor.execute {
      try {
        val socket = Socket()
        socket.connect(InetSocketAddress(host, port), 8_000)
        attachPeerSocket(socket, isHostSide = false)
        if (initialMessage != null) {
          val writer = writerRef.get()
          if (writer != null) {
            synchronized(writer) {
              writer.write(initialMessage.trimEnd())
              writer.write("\n")
              writer.flush()
            }
          }
        }
      } catch (error: Exception) {
        onError("TCP connect failed: ${error.message}")
        onPeerDisconnected()
      }
    }
  }

  fun send(json: String) {
    executor.execute {
      try {
        val writer = writerRef.get()
        if (writer == null) {
          // Expected during teardown / before connect — do not spam JS errors.
          return@execute
        }
        synchronized(writer) {
          writer.write(json.trimEnd())
          writer.write("\n")
          writer.flush()
        }
      } catch (error: Exception) {
        onError("TCP send failed: ${error.message}")
      }
    }
  }

  fun takePendingJoin(): String? {
    val join = pendingJoinJson
    pendingJoinJson = null
    awaitingDecision = false
    return join
  }

  fun isBusy(): Boolean = hasActivePeer.get() || awaitingDecision

  /** Write a final frame, then drop the peer so the next client can connect. */
  fun sendThenClosePeer(json: String) {
    val writer = writerRef.get()
    if (writer != null) {
      try {
        synchronized(writer) {
          writer.write(json.trimEnd())
          writer.write("\n")
          writer.flush()
        }
      } catch (_: Exception) {
        // Peer may already be gone.
      }
    }
    closePeer()
  }

  fun closePeer() {
    synchronized(peerLock) {
      closeSocket(clientSocketRef.getAndSet(null))
      writerRef.set(null)
      hasActivePeer.set(false)
      awaitingDecision = false
      pendingJoinJson = null
    }
  }

  fun stop() {
    running.set(false)
    closePeer()
    closeSocket(serverSocketRef.getAndSet(null))
  }

  fun shutdown() {
    stop()
    executor.shutdownNow()
  }

  private fun stopClientOnly() {
    closePeer()
  }

  private fun handleIncomingSocket(socket: Socket) {
    if (isBusy()) {
      // Second client: reply busy then close.
      try {
        val writer =
            BufferedWriter(OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8))
        writer.write("""{"type":"busy","payload":{"reason":"host_busy"}}""")
        writer.write("\n")
        writer.flush()
      } catch (_: Exception) {
        // ignore
      } finally {
        closeSocket(socket)
      }
      return
    }

    attachPeerSocket(socket, isHostSide = true)
  }

  private fun attachPeerSocket(socket: Socket, isHostSide: Boolean) {
    closePeer()
    synchronized(peerLock) {
      clientSocketRef.set(socket)
      hasActivePeer.set(true)
      awaitingDecision = false
      pendingJoinJson = null
    }
    val writer =
        BufferedWriter(OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8))
    writerRef.set(writer)
    val remote = socket.inetAddress?.hostAddress ?: "unknown"
    onPeerConnected(remote)

    executor.execute {
      try {
        val reader =
            BufferedReader(InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8))
        while (running.get()) {
          val payload = reader.readLine() ?: break
          if (payload.isBlank()) {
            continue
          }
          if (isHostSide && looksLikeJoin(payload)) {
            synchronized(peerLock) {
              if (clientSocketRef.get() === socket && !awaitingDecision && pendingJoinJson == null) {
                pendingJoinJson = payload
                awaitingDecision = true
              }
            }
          }
          onMessage(payload)
        }
      } catch (_: Exception) {
        // Socket closed or read error.
      } finally {
        val stillCurrent = clientSocketRef.get() === socket
        if (stillCurrent) {
          closePeer()
          onPeerDisconnected()
        }
      }
    }
  }

  private fun looksLikeJoin(json: String): Boolean =
      json.contains("\"type\"") && json.contains("join")

  private fun closeSocket(socket: ServerSocket?) {
    runCatching { socket?.close() }
  }

  private fun closeSocket(socket: Socket?) {
    runCatching { socket?.close() }
  }
}
