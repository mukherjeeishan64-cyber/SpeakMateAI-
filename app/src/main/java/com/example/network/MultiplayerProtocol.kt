package com.example.network

import com.example.spy.ChatEntry
import com.example.spy.ClueEntry
import com.example.spy.GameLanguage
import com.example.spy.GamePhase
import com.example.spy.PublicRoomSummary
import com.example.spy.RoomPlayerView
import com.example.spy.RoomSettings
import com.example.spy.RoomStateView
import com.example.spy.SpyRole
import com.example.spy.WinningFaction
import com.example.spy.WordCategory
import org.json.JSONArray
import org.json.JSONObject

sealed class ServerEvent {
  data class Welcome(val playerId: String, val publicRooms: List<PublicRoomSummary>) : ServerEvent()

  data class PublicRooms(val rooms: List<PublicRoomSummary>) : ServerEvent()

  data class RoomState(val room: RoomStateView) : ServerEvent()

  data object LeftRoom : ServerEvent()

  data class RoomError(val message: String) : ServerEvent()

  data class Reaction(val playerId: String, val playerName: String, val emoji: String) :
    ServerEvent()
}

object MultiplayerProtocol {
  fun encodeHello(playerId: String, playerName: String, avatarId: Int): String =
    JSONObject()
      .put("type", "HELLO")
      .put("playerId", playerId)
      .put("playerName", playerName)
      .put("avatarId", avatarId)
      .toString()

  fun encodeListPublicRooms(): String = JSONObject().put("type", "LIST_PUBLIC_ROOMS").toString()

  fun encodeCreateRoom(playerName: String, avatarId: Int, settings: RoomSettings): String =
    JSONObject()
      .put("type", "CREATE_ROOM")
      .put("playerName", playerName)
      .put("avatarId", avatarId)
      .put("settings", settingsToJson(settings))
      .toString()

  fun encodeJoinRoom(roomCode: String, playerName: String, avatarId: Int): String =
    JSONObject()
      .put("type", "JOIN_ROOM")
      .put("roomCode", roomCode)
      .put("playerName", playerName)
      .put("avatarId", avatarId)
      .toString()

  fun encodeLeaveRoom(): String = JSONObject().put("type", "LEAVE_ROOM").toString()

  fun encodeUpdateSettings(settings: RoomSettings): String =
    JSONObject()
      .put("type", "UPDATE_SETTINGS")
      .put("settings", settingsToJson(settings))
      .toString()

  fun encodeToggleReady(): String = JSONObject().put("type", "TOGGLE_READY").toString()

  fun encodeAddBot(): String = JSONObject().put("type", "ADD_BOT").toString()

  fun encodeRemoveBot(botId: String): String =
    JSONObject().put("type", "REMOVE_BOT").put("botId", botId).toString()

  fun encodeStartGame(): String = JSONObject().put("type", "START_GAME").toString()

  fun encodeMarkWordSeen(): String = JSONObject().put("type", "MARK_WORD_SEEN").toString()

  fun encodeSubmitClue(clue: String): String =
    JSONObject().put("type", "SUBMIT_CLUE").put("clue", clue).toString()

  fun encodeCastVote(targetId: String): String =
    JSONObject().put("type", "CAST_VOTE").put("targetId", targetId).toString()

  fun encodeMrWhiteGuess(guess: String): String =
    JSONObject().put("type", "SUBMIT_MR_WHITE_GUESS").put("guess", guess).toString()

  fun encodeNextRound(): String = JSONObject().put("type", "NEXT_ROUND").toString()

  fun encodeSendChat(text: String): String =
    JSONObject().put("type", "SEND_CHAT").put("text", text).toString()

  fun encodeSendReaction(emoji: String): String =
    JSONObject().put("type", "SEND_REACTION").put("emoji", emoji).toString()

  private fun settingsToJson(s: RoomSettings): JSONObject =
    JSONObject()
      .put("maxPlayers", s.maxPlayers)
      .put("undercoverCount", s.undercoverCount)
      .put("mrWhiteEnabled", s.mrWhiteEnabled)
      .put("category", s.category.name)
      .put("language", s.language.name)
      .put("clueSeconds", s.clueSeconds)
      .put("isPublic", s.isPublic)

  fun decode(raw: String): ServerEvent? {
    return try {
      val json = JSONObject(raw)
      when (json.optString("type")) {
        "WELCOME" ->
          ServerEvent.Welcome(
            playerId = json.optString("playerId"),
            publicRooms = parsePublicRooms(json.optJSONArray("publicRooms")),
          )
        "PUBLIC_ROOMS" ->
          ServerEvent.PublicRooms(rooms = parsePublicRooms(json.optJSONArray("rooms")))
        "ROOM_STATE" -> {
          val roomObj = json.optJSONObject("room") ?: return null
          ServerEvent.RoomState(parseRoomState(roomObj))
        }
        "LEFT_ROOM" -> ServerEvent.LeftRoom
        "ROOM_ERROR" ->
          ServerEvent.RoomError(message = json.optString("message", "Server notice"))
        "REACTION" ->
          ServerEvent.Reaction(
            playerId = json.optString("playerId"),
            playerName = json.optString("playerName", "Agent"),
            emoji = json.optString("emoji", "👀"),
          )
        else -> null
      }
    } catch (_: Throwable) {
      null
    }
  }

  private fun parsePublicRooms(arr: JSONArray?): List<PublicRoomSummary> {
    if (arr == null) return emptyList()
    val list = mutableListOf<PublicRoomSummary>()
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      list.add(
        PublicRoomSummary(
          roomCode = obj.optString("roomCode"),
          hostName = obj.optString("hostName", "Host"),
          playerCount = obj.optInt("playerCount", 1),
          maxPlayers = obj.optInt("maxPlayers", 8),
          category = parseCategory(obj.optString("category")),
          language = parseLanguage(obj.optString("language")),
          phase = parsePhase(obj.optString("phase")),
        ),
      )
    }
    return list
  }

  private fun parseRoomState(obj: JSONObject): RoomStateView {
    val settingsObj = obj.optJSONObject("settings")
    val settings =
      if (settingsObj != null) {
        RoomSettings(
          maxPlayers = settingsObj.optInt("maxPlayers", 8),
          undercoverCount = settingsObj.optInt("undercoverCount", 1),
          mrWhiteEnabled = settingsObj.optBoolean("mrWhiteEnabled", true),
          category = parseCategory(settingsObj.optString("category")),
          language = parseLanguage(settingsObj.optString("language")),
          clueSeconds = settingsObj.optInt("clueSeconds", 45),
          isPublic = settingsObj.optBoolean("isPublic", true),
        )
      } else {
        RoomSettings()
      }

    val playersArr = obj.optJSONArray("players")
    val players = mutableListOf<RoomPlayerView>()
    if (playersArr != null) {
      for (i in 0 until playersArr.length()) {
        val p = playersArr.optJSONObject(i) ?: continue
        players.add(
          RoomPlayerView(
            playerId = p.optString("playerId"),
            playerName = p.optString("playerName", "Agent"),
            avatarId = p.optInt("avatarId", 0),
            isHost = p.optBoolean("isHost", false),
            isBot = p.optBoolean("isBot", false),
            connected = p.optBoolean("connected", true),
            alive = p.optBoolean("alive", true),
            ready = p.optBoolean("ready", false),
            hasSeenWord = p.optBoolean("hasSeenWord", false),
            hasSubmittedClue = p.optBoolean("hasSubmittedClue", false),
            hasVoted = p.optBoolean("hasVoted", false),
            score = p.optInt("score", 0),
            winStreak = p.optInt("winStreak", 0),
            role = parseNullableRole(p.optString("role")),
            word = optNullableString(p, "word"),
          ),
        )
      }
    }

    val cluesArr = obj.optJSONArray("clues")
    val clues = mutableListOf<ClueEntry>()
    if (cluesArr != null) {
      for (i in 0 until cluesArr.length()) {
        val c = cluesArr.optJSONObject(i) ?: continue
        clues.add(
          ClueEntry(
            id = c.optString("id"),
            round = c.optInt("round", 1),
            playerId = c.optString("playerId"),
            playerName = c.optString("playerName"),
            text = c.optString("text"),
            timestampMs = c.optLong("timestampMs", 0L),
          ),
        )
      }
    }

    val voteCountsObj = obj.optJSONObject("voteCounts")
    val voteCounts = mutableMapOf<String, Int>()
    if (voteCountsObj != null) {
      val keys = voteCountsObj.keys()
      while (keys.hasNext()) {
        val k = keys.next()
        voteCounts[k] = voteCountsObj.optInt(k, 0)
      }
    }

    val chatArr = obj.optJSONArray("chat")
    val chat = mutableListOf<ChatEntry>()
    if (chatArr != null) {
      for (i in 0 until chatArr.length()) {
        val ch = chatArr.optJSONObject(i) ?: continue
        chat.add(
          ChatEntry(
            id = ch.optString("id"),
            senderId = ch.optString("senderId"),
            senderName = ch.optString("senderName"),
            text = ch.optString("text"),
            isSystem = ch.optBoolean("isSystem", false),
            timestampMs = ch.optLong("timestampMs", 0L),
          ),
        )
      }
    }

    return RoomStateView(
      roomCode = obj.optString("roomCode"),
      phase = parsePhase(obj.optString("phase")),
      settings = settings,
      roundNumber = obj.optInt("roundNumber", 0),
      subRound = obj.optInt("subRound", 1),
      players = players,
      myPlayerId = obj.optString("myPlayerId"),
      myRole = parseNullableRole(obj.optString("myRole")),
      myWord = optNullableString(obj, "myWord"),
      currentTurnPlayerId = optNullableString(obj, "currentTurnPlayerId"),
      timeRemainingSec = obj.optInt("timeRemainingSec", 0),
      clues = clues,
      voteCounts = voteCounts,
      myVoteTargetId = optNullableString(obj, "myVoteTargetId"),
      eliminatedPlayerId = optNullableString(obj, "eliminatedPlayerId"),
      eliminatedPlayerName = optNullableString(obj, "eliminatedPlayerName"),
      eliminatedPlayerRole = parseNullableRole(obj.optString("eliminatedPlayerRole")),
      mrWhitePlayerId = optNullableString(obj, "mrWhitePlayerId"),
      mrWhiteGuessText = optNullableString(obj, "mrWhiteGuessText"),
      winner = parseWinningFaction(obj.optString("winner")),
      winReason = optNullableString(obj, "winReason"),
      secretWord = optNullableString(obj, "secretWord"),
      undercoverWord = optNullableString(obj, "undercoverWord"),
      chat = chat,
    )
  }

  private fun optNullableString(obj: JSONObject, key: String): String? {
    if (!obj.has(key) || obj.isNull(key)) return null
    val str = obj.optString(key, "")
    return if (str == "null" || str.isBlank()) null else str
  }

  private fun parseCategory(raw: String): WordCategory =
    WordCategory.entries.firstOrNull { it.name == raw } ?: WordCategory.MIXED

  private fun parseLanguage(raw: String): GameLanguage =
    if (raw == "BN") GameLanguage.BN else GameLanguage.EN

  private fun parsePhase(raw: String): GamePhase =
    GamePhase.entries.firstOrNull { it.name == raw } ?: GamePhase.LOBBY

  private fun parseNullableRole(raw: String?): SpyRole? =
    if (raw.isNullOrBlank() || raw == "null") null
    else SpyRole.entries.firstOrNull { it.name == raw }

  private fun parseWinningFaction(raw: String?): WinningFaction? =
    if (raw.isNullOrBlank() || raw == "null") null
    else WinningFaction.entries.firstOrNull { it.name == raw }
}
