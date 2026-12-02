package com.example.viewmodel

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.network.MultiplayerClient
import com.example.network.MultiplayerProtocol
import com.example.network.ServerEvent
import com.example.spy.GameLanguage
import com.example.spy.GamePhase
import com.example.spy.PublicRoomSummary
import com.example.spy.RoomSettings
import com.example.spy.RoomStateView
import java.util.UUID
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class LiveReaction(val playerName: String, val emoji: String, val seq: Long)

class SpyGameViewModel(app: Application) : AndroidViewModel(app) {
  companion object {
    const val DEFAULT_SERVER_URL =
      "wss://ais-pre-hpsvinbqgiwx4ppt66z2ys-1007748316864.asia-southeast1.run.app/ws"
    private const val PREFS_NAME = "shadowword_prefs"
  }

  private val prefs = app.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  private val _playerId = MutableStateFlow(loadOrCreatePlayerId())
  val playerId: StateFlow<String> = _playerId.asStateFlow()

  private val _playerName = MutableStateFlow(prefs.getString("player_name", "") ?: "")
  val playerName: StateFlow<String> = _playerName.asStateFlow()

  private val _avatarId = MutableStateFlow(prefs.getInt("avatar_id", 0).coerceIn(0, 7))
  val avatarId: StateFlow<Int> = _avatarId.asStateFlow()

  private val _uiLanguage =
    MutableStateFlow(
      if (prefs.getString("ui_lang", "EN") == "BN") GameLanguage.BN else GameLanguage.EN,
    )
  val uiLanguage: StateFlow<GameLanguage> = _uiLanguage.asStateFlow()

  private val _serverUrl =
    MutableStateFlow(prefs.getString("server_url", DEFAULT_SERVER_URL) ?: DEFAULT_SERVER_URL)
  val serverUrl: StateFlow<String> = _serverUrl.asStateFlow()

  private val _isConnected = MutableStateFlow(false)
  val isConnected: StateFlow<Boolean> = _isConnected.asStateFlow()

  private val _publicRooms = MutableStateFlow<List<PublicRoomSummary>>(emptyList())
  val publicRooms: StateFlow<List<PublicRoomSummary>> = _publicRooms.asStateFlow()

  private val _room = MutableStateFlow<RoomStateView?>(null)
  val room: StateFlow<RoomStateView?> = _room.asStateFlow()

  private val _secondsLeft = MutableStateFlow(0)
  val secondsLeft: StateFlow<Int> = _secondsLeft.asStateFlow()

  private val _toastMessage = MutableStateFlow<String?>(null)
  val toastMessage: StateFlow<String?> = _toastMessage.asStateFlow()

  private val _liveReaction = MutableStateFlow<LiveReaction?>(null)
  val liveReaction: StateFlow<LiveReaction?> = _liveReaction.asStateFlow()

  private var reconnectJob: Job? = null
  private var timerJob: Job? = null
  private var reactionClearJob: Job? = null

  private val client =
    MultiplayerClient(
      onConnected = {
        viewModelScope.launch {
          _isConnected.value = true
          sendHello()
        }
      },
      onEventReceived = { event ->
        viewModelScope.launch { handleServerEvent(event) }
      },
      onDisconnected = { _ ->
        viewModelScope.launch {
          _isConnected.value = false
          scheduleReconnect()
        }
      },
    )

  init {
    connectToServer()
  }

  private fun loadOrCreatePlayerId(): String {
    val saved = prefs.getString("player_id", null)
    if (!saved.isNullOrBlank()) return saved
    val created = "and_${UUID.randomUUID().toString().replace("-", "").take(12)}"
    prefs.edit().putString("player_id", created).apply()
    return created
  }

  private fun effectiveName(): String =
    _playerName.value.trim().ifBlank { "Agent_${_playerId.value.takeLast(4).uppercase()}" }

  fun updatePlayerName(name: String) {
    val clean = name.take(20)
    _playerName.value = clean
    prefs.edit().putString("player_name", clean).apply()
  }

  fun selectAvatar(id: Int) {
    val clamped = id.coerceIn(0, 7)
    _avatarId.value = clamped
    prefs.edit().putInt("avatar_id", clamped).apply()
  }

  fun toggleUiLanguage() {
    val next = if (_uiLanguage.value == GameLanguage.EN) GameLanguage.BN else GameLanguage.EN
    _uiLanguage.value = next
    prefs.edit().putString("ui_lang", next.name).apply()
  }

  fun updateServerUrl(newUrl: String) {
    val clean = newUrl.trim().ifBlank { DEFAULT_SERVER_URL }
    _serverUrl.value = clean
    prefs.edit().putString("server_url", clean).apply()
    connectToServer()
  }

  fun connectToServer() {
    reconnectJob?.cancel()
    client.connect(_serverUrl.value)
  }

  private fun scheduleReconnect() {
    reconnectJob?.cancel()
    reconnectJob =
      viewModelScope.launch {
        delay(2500)
        client.connect(_serverUrl.value)
      }
  }

  private fun sendHello() {
    client.sendRaw(
      MultiplayerProtocol.encodeHello(_playerId.value, effectiveName(), _avatarId.value),
    )
  }

  private fun handleServerEvent(event: ServerEvent) {
    when (event) {
      is ServerEvent.Welcome -> {
        if (event.playerId.isNotBlank()) {
          _playerId.value = event.playerId
        }
        _publicRooms.value = event.publicRooms
      }
      is ServerEvent.PublicRooms -> {
        _publicRooms.value = event.rooms
      }
      is ServerEvent.RoomState -> {
        _room.value = event.room
        startLocalCountdown(event.room.timeRemainingSec, event.room.phase)
      }
      is ServerEvent.LeftRoom -> {
        _room.value = null
        timerJob?.cancel()
        _secondsLeft.value = 0
      }
      is ServerEvent.RoomError -> {
        _toastMessage.value = event.message
      }
      is ServerEvent.Reaction -> {
        _liveReaction.value = LiveReaction(event.playerName, event.emoji, System.currentTimeMillis())
        reactionClearJob?.cancel()
        reactionClearJob =
          viewModelScope.launch {
            delay(2500)
            _liveReaction.value = null
          }
      }
    }
  }

  private fun startLocalCountdown(initialSec: Int, phase: GamePhase) {
    timerJob?.cancel()
    _secondsLeft.value = initialSec
    if (initialSec <= 0 || phase == GamePhase.LOBBY || phase == GamePhase.ROUND_OVER) return
    timerJob =
      viewModelScope.launch {
        while (_secondsLeft.value > 0) {
          delay(1000)
          _secondsLeft.value = (_secondsLeft.value - 1).coerceAtLeast(0)
        }
      }
  }

  fun refreshPublicRooms() {
    sendChecked(MultiplayerProtocol.encodeListPublicRooms())
  }

  fun createRoom() {
    sendChecked(
      MultiplayerProtocol.encodeCreateRoom(
        playerName = effectiveName(),
        avatarId = _avatarId.value,
        settings = RoomSettings(language = _uiLanguage.value),
      ),
    )
  }

  fun joinRoom(roomCode: String) {
    val clean = roomCode.trim().uppercase().filter { it.isLetterOrDigit() }
    if (clean.length < 4) {
      _toastMessage.value =
        if (_uiLanguage.value == GameLanguage.BN) "সঠিক রুম কোড লিখুন।"
        else "Enter a valid room code first."
      return
    }
    sendChecked(
      MultiplayerProtocol.encodeJoinRoom(
        roomCode = clean,
        playerName = effectiveName(),
        avatarId = _avatarId.value,
      ),
    )
  }

  fun leaveRoom() {
    sendChecked(MultiplayerProtocol.encodeLeaveRoom())
  }

  fun updateSettings(settings: RoomSettings) {
    sendChecked(MultiplayerProtocol.encodeUpdateSettings(settings))
  }

  fun toggleReady() {
    sendChecked(MultiplayerProtocol.encodeToggleReady())
  }

  fun addBot() {
    sendChecked(MultiplayerProtocol.encodeAddBot())
  }

  fun removeBot(botId: String) {
    sendChecked(MultiplayerProtocol.encodeRemoveBot(botId))
  }

  fun startGame() {
    sendChecked(MultiplayerProtocol.encodeStartGame())
  }

  fun markWordSeen() {
    sendChecked(MultiplayerProtocol.encodeMarkWordSeen())
  }

  fun submitClue(clue: String) {
    val trimmed = clue.trim()
    if (trimmed.isNotEmpty()) {
      sendChecked(MultiplayerProtocol.encodeSubmitClue(trimmed))
    }
  }

  fun castVote(targetId: String) {
    sendChecked(MultiplayerProtocol.encodeCastVote(targetId))
  }

  fun submitMrWhiteGuess(guess: String) {
    val trimmed = guess.trim()
    if (trimmed.isNotEmpty()) {
      sendChecked(MultiplayerProtocol.encodeMrWhiteGuess(trimmed))
    }
  }

  fun nextRound() {
    sendChecked(MultiplayerProtocol.encodeNextRound())
  }

  fun sendChat(text: String) {
    val trimmed = text.trim()
    if (trimmed.isNotEmpty()) {
      sendChecked(MultiplayerProtocol.encodeSendChat(trimmed))
    }
  }

  fun sendReaction(emoji: String) {
    sendChecked(MultiplayerProtocol.encodeSendReaction(emoji))
  }

  fun clearToast() {
    _toastMessage.value = null
  }

  fun showToast(msg: String) {
    _toastMessage.value = msg
  }

  private fun sendChecked(payload: String) {
    if (!client.sendRaw(payload)) {
      _toastMessage.value =
        if (_uiLanguage.value == GameLanguage.BN) "সার্ভারের সাথে সংযোগ নেই..."
        else "Connecting to game server..."
      connectToServer()
    }
  }

  override fun onCleared() {
    reconnectJob?.cancel()
    timerJob?.cancel()
    client.disconnect()
    super.onCleared()
  }
}
