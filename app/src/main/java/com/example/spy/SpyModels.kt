package com.example.spy

import androidx.compose.ui.graphics.Color

enum class SpyRole {
  AGENT,
  UNDERCOVER,
  MR_WHITE,
}

enum class GamePhase {
  LOBBY,
  ROLE_REVEAL,
  CLUE_ROUND,
  DISCUSSION_VOTE,
  MR_WHITE_GUESS,
  ROUND_OVER,
}

enum class WinningFaction {
  AGENTS,
  INFILTRATORS,
  MR_WHITE,
}

enum class GameLanguage {
  EN,
  BN,
}

enum class WordCategory(val labelEn: String, val labelBn: String) {
  MIXED("All-Star Mix", "সব ক্যাটাগরি"),
  FOOD("Food & Drinks", "খাবার ও পানীয়"),
  GAMING("Gaming & Esports", "গেমিং ও ই-স্পোর্টস"),
  DESI_CAMPUS("Desi & Campus", "দেশি ও ক্যাম্পাস"),
  MOVIES("Movies & Heroes", "মুভি ও হিরো"),
  PLACES("Places & Travel", "স্থান ও ভ্রমণ"),
}

data class RoomSettings(
  val maxPlayers: Int = 8,
  val undercoverCount: Int = 1,
  val mrWhiteEnabled: Boolean = true,
  val category: WordCategory = WordCategory.MIXED,
  val language: GameLanguage = GameLanguage.EN,
  val clueSeconds: Int = 45,
  val isPublic: Boolean = true,
)

data class RoomPlayerView(
  val playerId: String,
  val playerName: String,
  val avatarId: Int,
  val isHost: Boolean,
  val isBot: Boolean,
  val connected: Boolean,
  val alive: Boolean,
  val ready: Boolean,
  val hasSeenWord: Boolean,
  val hasSubmittedClue: Boolean,
  val hasVoted: Boolean,
  val score: Int,
  val winStreak: Int,
  val role: SpyRole?,
  val word: String?,
)

data class ClueEntry(
  val id: String,
  val round: Int,
  val playerId: String,
  val playerName: String,
  val text: String,
  val timestampMs: Long,
)

data class ChatEntry(
  val id: String,
  val senderId: String,
  val senderName: String,
  val text: String,
  val isSystem: Boolean,
  val timestampMs: Long,
)

data class PublicRoomSummary(
  val roomCode: String,
  val hostName: String,
  val playerCount: Int,
  val maxPlayers: Int,
  val category: WordCategory,
  val language: GameLanguage,
  val phase: GamePhase,
)

data class RoomStateView(
  val roomCode: String,
  val phase: GamePhase,
  val settings: RoomSettings,
  val roundNumber: Int,
  val subRound: Int,
  val players: List<RoomPlayerView>,
  val myPlayerId: String,
  val myRole: SpyRole?,
  val myWord: String?,
  val currentTurnPlayerId: String?,
  val timeRemainingSec: Int,
  val clues: List<ClueEntry>,
  val voteCounts: Map<String, Int>,
  val myVoteTargetId: String?,
  val eliminatedPlayerId: String?,
  val eliminatedPlayerName: String?,
  val eliminatedPlayerRole: SpyRole?,
  val mrWhitePlayerId: String?,
  val mrWhiteGuessText: String?,
  val winner: WinningFaction?,
  val winReason: String?,
  val secretWord: String?,
  val undercoverWord: String?,
  val chat: List<ChatEntry>,
)

data class AvatarOption(val id: Int, val label: String, val code: String, val accent: Color)

val AVATAR_OPTIONS =
  listOf(
    AvatarOption(0, "Falcon", "FLC", Color(0xFFF59E0B)),
    AvatarOption(1, "Viper", "VPR", Color(0xFF10B981)),
    AvatarOption(2, "Cipher", "CPH", Color(0xFF38BDF8)),
    AvatarOption(3, "Raven", "RVN", Color(0xFFFB7185)),
    AvatarOption(4, "Ghost", "GHT", Color(0xFFE2E8F0)),
    AvatarOption(5, "Tiger", "TGR", Color(0xFFFB923C)),
    AvatarOption(6, "Cobalt", "CBL", Color(0xFF60A5FA)),
    AvatarOption(7, "Nova", "NVA", Color(0xFFFBBF24)),
  )

data class SpyCopy(
  val heroTitle: String,
  val heroSub: String,
  val codenameLabel: String,
  val createRoomBtn: String,
  val joinCodePlaceholder: String,
  val joinRoomBtn: String,
  val publicRoomsTitle: String,
  val noPublicRooms: String,
  val howToPlayTitle: String,
  val roleAgentDesc: String,
  val roleUndercoverDesc: String,
  val roleMrWhiteDesc: String,
  val addBotBtn: String,
  val startMatchBtn: String,
  val needPlayersHint: String,
  val holdRevealTitle: String,
  val holdRevealHint: String,
  val holdToPeekBtn: String,
  val confirmReadyBtn: String,
  val waitingOthers: String,
  val cluePhaseTitle: String,
  val yourTurnClue: String,
  val sendClueBtn: String,
  val waitingClueFrom: String,
  val votePhaseTitle: String,
  val voteHint: String,
  val skipVoteBtn: String,
  val mrWhiteGuessTitle: String,
  val mrWhiteGuessSub: String,
  val submitGuessBtn: String,
  val nextRoundBtn: String,
  val leaveRoomBtn: String,
  val chatPlaceholder: String,
)

fun spyCopy(lang: GameLanguage): SpyCopy =
  if (lang == GameLanguage.BN) {
    SpyCopy(
      heroTitle = "মিশে যাওয়ার আগেই খুঁজে বের করুন আসল স্পাইকে",
      heroSub = "৩–১০ জন বন্ধুর রিয়েল-টাইম সোশ্যাল ডিডাকশন গেম। এজেন্ট, আন্ডারকভার ও মি. হোয়াইট!",
      codenameLabel = "আপনার এজেন্ট নাম",
      createRoomBtn = "নতুন রুম তৈরি করুন",
      joinCodePlaceholder = "৬ অক্ষরের কোড",
      joinRoomBtn = "রুমে ঢুকুন",
      publicRoomsTitle = "লাইভ পাবলিক রুম",
      noPublicRooms = "এই মুহূর্তে কোনো পাবলিক রুম নেই। নতুন রুম তৈরি করে বন্ধুদের কোড দিন।",
      howToPlayTitle = "তিনটি গোপন ভূমিকা",
      roleAgentDesc = "আসল গোপন শব্দ পাবে। বুদ্ধি করে ক্লু দিয়ে স্পাই ধরবে।",
      roleUndercoverDesc = "কাছাকাছি শব্দ পাবে। ধরা না পড়ে সবার সাথে মিশে থাকবে।",
      roleMrWhiteDesc = "কোনো শব্দ পাবে না! ক্লু শুনে অনুমান করে আসল শব্দ বলতে পারলে একাই জিতবে।",
      addBotBtn = "বট যোগ করুন",
      startMatchBtn = "খেলা শুরু করুন",
      needPlayersHint = "খেলা শুরু করতে কমপক্ষে ৩ জন প্লেয়ার লাগবে।",
      holdRevealTitle = "গোপন শব্দের কার্ড",
      holdRevealHint = "নিচের বাটন চেপে ধরে নিজের শব্দ দেখুন যাতে পাশের কেউ না দেখে।",
      holdToPeekBtn = "শব্দ দেখতে চেপে ধরুন",
      confirmReadyBtn = "দেখেছি, প্রস্তুত",
      waitingOthers = "বাকিদের জন্য অপেক্ষা...",
      cluePhaseTitle = "ক্লু দেওয়ার পালা",
      yourTurnClue = "আপনার পালা! ১–৩ শব্দের ক্লু দিন:",
      sendClueBtn = "পাঠান",
      waitingClueFrom = "ক্লু দিচ্ছেন:",
      votePhaseTitle = "আলোচনা ও স্পাই ভোট",
      voteHint = "যাকে স্পাই মনে হয় তার কার্ডে ট্যাপ করে ভোট দিন।",
      skipVoteBtn = "ভোট স্কিপ",
      mrWhiteGuessTitle = "মি. হোয়াইটের শেষ সুযোগ!",
      mrWhiteGuessSub = "ধরা পড়লেও আসল গোপন শব্দটি বলতে পারলে মি. হোয়াইট একাই জিতে যাবে!",
      submitGuessBtn = "উত্তর জমা দিন",
      nextRoundBtn = "পরের রাউন্ড খেলুন",
      leaveRoomBtn = "রুম ছাড়ুন",
      chatPlaceholder = "আলোচনা করুন বা সন্দেহ জানান...",
    )
  } else {
    SpyCopy(
      heroTitle = "Find the Undercover Before They Blend In",
      heroSub = "Real-time social deduction for 3–10 friends. Agents, Undercover, and Mr. White!",
      codenameLabel = "Agent Codename",
      createRoomBtn = "Create Mission Room",
      joinCodePlaceholder = "6-letter code",
      joinRoomBtn = "Join Room",
      publicRoomsTitle = "Live Public Rooms",
      noPublicRooms = "No open public rooms right now. Create one above and share the code.",
      howToPlayTitle = "Three Secret Roles",
      roleAgentDesc = "Gets the true Secret Word. Give subtle clues and vote out the spies.",
      roleUndercoverDesc = "Gets a closely related word. Listen carefully and blend in.",
      roleMrWhiteDesc = "Gets no word at all. Bluff from clues—or guess the secret word if caught!",
      addBotBtn = "Add Bot Agent",
      startMatchBtn = "Launch Mission",
      needPlayersHint = "Need at least 3 players to launch (invite friends or add bots).",
      holdRevealTitle = "Classified Word Dossier",
      holdRevealHint = "Press and hold below to peek privately without anyone seeing.",
      holdToPeekBtn = "Hold to Reveal Word",
      confirmReadyBtn = "Got It, Ready",
      waitingOthers = "Waiting for others...",
      cluePhaseTitle = "Clue Transmission",
      yourTurnClue = "Your turn! Enter a 1–3 word clue:",
      sendClueBtn = "Send Clue",
      waitingClueFrom = "Waiting for clue from:",
      votePhaseTitle = "Discussion & Vote",
      voteHint = "Tap a player card below to cast or switch your elimination vote.",
      skipVoteBtn = "Skip Vote",
      mrWhiteGuessTitle = "Mr. White Final Escape!",
      mrWhiteGuessSub = "Caught—but can steal victory by guessing the Agents' Secret Word!",
      submitGuessBtn = "Submit Guess",
      nextRoundBtn = "Play Next Round",
      leaveRoomBtn = "Leave Room",
      chatPlaceholder = "Discuss clues or accuse someone...",
    )
  }
