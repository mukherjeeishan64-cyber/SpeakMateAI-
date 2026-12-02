package com.example.network

import java.util.concurrent.TimeUnit
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

class MultiplayerClient(
  private val onConnected: () -> Unit,
  private val onEventReceived: (ServerEvent) -> Unit,
  private val onDisconnected: (String) -> Unit,
) {
  private val httpClient =
    OkHttpClient.Builder()
      .connectTimeout(10, TimeUnit.SECONDS)
      .readTimeout(0, TimeUnit.MILLISECONDS)
      .pingInterval(15, TimeUnit.SECONDS)
      .build()

  private var webSocket: WebSocket? = null

  fun connect(wsUrl: String) {
    disconnect()
    val trimmed = wsUrl.trim()
    val normalizedUrl =
      when {
        trimmed.startsWith("ws://") || trimmed.startsWith("wss://") -> trimmed
        trimmed.startsWith("https://") -> "wss://${trimmed.removePrefix("https://")}"
        trimmed.startsWith("http://") -> "ws://${trimmed.removePrefix("http://")}"
        else -> "wss://$trimmed"
      }
    val request = Request.Builder().url(normalizedUrl).build()
    webSocket =
      httpClient.newWebSocket(
        request,
        object : WebSocketListener() {
          override fun onOpen(webSocket: WebSocket, response: Response) {
            onConnected()
          }

          override fun onMessage(webSocket: WebSocket, text: String) {
            MultiplayerProtocol.decode(text)?.let(onEventReceived)
          }

          override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(1000, null)
            onDisconnected(reason.ifBlank { "Disconnected from server" })
          }

          override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            onDisconnected(t.message ?: "Server connection failed")
          }
        },
      )
  }

  fun sendRaw(jsonText: String): Boolean = webSocket?.send(jsonText) == true

  fun disconnect() {
    webSocket?.close(1000, "Client closed")
    webSocket = null
  }
}
