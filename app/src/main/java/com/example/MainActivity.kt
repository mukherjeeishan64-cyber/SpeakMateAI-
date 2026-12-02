package com.example

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ExitToApp
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.SmartToy
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.spy.AVATAR_OPTIONS
import com.example.spy.GameLanguage
import com.example.spy.GamePhase
import com.example.spy.PublicRoomSummary
import com.example.spy.RoomPlayerView
import com.example.spy.RoomSettings
import com.example.spy.RoomStateView
import com.example.spy.SpyRole
import com.example.spy.WinningFaction
import com.example.spy.WordCategory
import com.example.spy.spyCopy
import com.example.ui.theme.ArenaCanvas
import com.example.ui.theme.ArenaCanvasElevated
import com.example.ui.theme.BorderHairline
import com.example.ui.theme.ChampionshipGold
import com.example.ui.theme.CrimsonDanger
import com.example.ui.theme.EmeraldAction
import com.example.ui.theme.MyApplicationTheme
import com.example.ui.theme.PorcelainWhite
import com.example.ui.theme.SurfaceCard
import com.example.ui.theme.SurfaceCardAlt
import com.example.ui.theme.TextMuted
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.viewmodel.LiveReaction
import com.example.viewmodel.SpyGameViewModel

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        ShadowWordApp()
      }
    }
  }
}

@Composable
fun ShadowWordApp(vm: SpyGameViewModel = viewModel()) {
  val context = LocalContext.current
  val playerName by vm.playerName.collectAsStateWithLifecycle()
  val avatarId by vm.avatarId.collectAsStateWithLifecycle()
  val uiLang by vm.uiLanguage.collectAsStateWithLifecycle()
  val serverUrl by vm.serverUrl.collectAsStateWithLifecycle()
  val isConnected by vm.isConnected.collectAsStateWithLifecycle()
  val publicRooms by vm.publicRooms.collectAsStateWithLifecycle()
  val room by vm.room.collectAsStateWithLifecycle()
  val secondsLeft by vm.secondsLeft.collectAsStateWithLifecycle()
  val toastMessage by vm.toastMessage.collectAsStateWithLifecycle()
  val liveReaction by vm.liveReaction.collectAsStateWithLifecycle()

  var showServerDialog by remember { mutableStateOf(false) }
  val snackbarHostState = remember { SnackbarHostState() }

  LaunchedEffect(toastMessage) {
    val msg = toastMessage
    if (msg != null) {
      snackbarHostState.showSnackbar(msg)
      vm.clearToast()
    }
  }

  Scaffold(
    modifier = Modifier.fillMaxSize().background(ArenaCanvas).systemBarsPadding(),
    containerColor = ArenaCanvas,
    snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
    topBar = {
      Surface(color = ArenaCanvasElevated, modifier = Modifier.fillMaxWidth()) {
        Row(
          modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
              modifier =
                Modifier.size(36.dp)
                  .clip(RoundedCornerShape(10.dp))
                  .background(SurfaceCard)
                  .border(1.dp, ChampionshipGold.copy(alpha = 0.5f), RoundedCornerShape(10.dp)),
              contentAlignment = Alignment.Center,
            ) {
              Icon(
                Icons.Rounded.Shield,
                contentDescription = "ShadowWord",
                tint = ChampionshipGold,
                modifier = Modifier.size(20.dp),
              )
            }
            Spacer(modifier = Modifier.width(10.dp))
            Column {
              Text(
                text = "ShadowWord",
                style = MaterialTheme.typography.titleMedium,
                color = TextPrimary,
                fontWeight = FontWeight.Bold,
              )
              Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                  modifier =
                    Modifier.size(7.dp)
                      .clip(CircleShape)
                      .background(if (isConnected) EmeraldAction else CrimsonDanger),
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                  text = if (isConnected) "Server Online" else "Reconnecting...",
                  style = MaterialTheme.typography.labelSmall,
                  color = TextSecondary,
                )
              }
            }
          }

          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            OutlinedButton(
              onClick = vm::toggleUiLanguage,
              shape = RoundedCornerShape(10.dp),
              border = androidx.compose.foundation.BorderStroke(1.dp, BorderHairline),
              contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 10.dp, vertical = 6.dp),
            ) {
              Icon(
                Icons.Rounded.Language,
                contentDescription = null,
                tint = ChampionshipGold,
                modifier = Modifier.size(16.dp),
              )
              Spacer(modifier = Modifier.width(4.dp))
              Text(
                text = if (uiLang == GameLanguage.EN) "বাংলা" else "EN",
                color = TextPrimary,
                style = MaterialTheme.typography.labelMedium,
              )
            }
            IconButton(onClick = { showServerDialog = true }) {
              Icon(
                Icons.Rounded.Settings,
                contentDescription = "Server Settings",
                tint = TextSecondary,
              )
            }
          }
        }
      }
    },
  ) { innerPadding ->
    Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
      val currentRoom = room
      if (currentRoom == null) {
        HomeScreen(
          playerName = playerName,
          avatarId = avatarId,
          uiLang = uiLang,
          isConnected = isConnected,
          publicRooms = publicRooms,
          onNameChanged = vm::updatePlayerName,
          onAvatarSelected = vm::selectAvatar,
          onCreateRoom = vm::createRoom,
          onJoinRoom = vm::joinRoom,
          onRefreshPublic = vm::refreshPublicRooms,
        )
      } else if (currentRoom.phase == GamePhase.LOBBY) {
        LobbyScreen(
          room = currentRoom,
          uiLang = uiLang,
          onCopyCode = {
            copyToClipboard(context, currentRoom.roomCode)
            vm.showToast("Room code ${currentRoom.roomCode} copied")
          },
          onUpdateSettings = vm::updateSettings,
          onToggleReady = vm::toggleReady,
          onAddBot = vm::addBot,
          onRemoveBot = vm::removeBot,
          onStartGame = vm::startGame,
          onLeaveRoom = vm::leaveRoom,
          onSendChat = vm::sendChat,
        )
      } else {
        ArenaScreen(
          room = currentRoom,
          uiLang = uiLang,
          secondsLeft = secondsLeft,
          liveReaction = liveReaction,
          onMarkWordSeen = vm::markWordSeen,
          onSubmitClue = vm::submitClue,
          onCastVote = vm::castVote,
          onSubmitMrWhiteGuess = vm::submitMrWhiteGuess,
          onNextRound = vm::nextRound,
          onLeaveRoom = vm::leaveRoom,
          onSendChat = vm::sendChat,
          onSendReaction = vm::sendReaction,
        )
      }
    }
  }

  if (showServerDialog) {
    var urlInput by remember(serverUrl) { mutableStateOf(serverUrl) }
    AlertDialog(
      onDismissRequest = { showServerDialog = false },
      containerColor = SurfaceCard,
      title = { Text("Game Server WebSocket URL", color = TextPrimary) },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text(
            text = "Connect to the live ShadowWord server or your local LAN server.",
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
          )
          OutlinedTextField(
            value = urlInput,
            onValueChange = { urlInput = it },
            singleLine = true,
            label = { Text("WebSocket URL") },
            colors = spyTextFieldColors(),
            modifier = Modifier.fillMaxWidth(),
          )
          TextButton(onClick = { urlInput = SpyGameViewModel.DEFAULT_SERVER_URL }) {
            Text("Reset to Default Cloud Server", color = ChampionshipGold)
          }
        }
      },
      confirmButton = {
        Button(
          onClick = {
            vm.updateServerUrl(urlInput)
            showServerDialog = false
          },
          colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
        ) {
          Text("Connect", fontWeight = FontWeight.Bold)
        }
      },
      dismissButton = {
        TextButton(onClick = { showServerDialog = false }) {
          Text("Cancel", color = TextSecondary)
        }
      },
    )
  }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun HomeScreen(
  playerName: String,
  avatarId: Int,
  uiLang: GameLanguage,
  isConnected: Boolean,
  publicRooms: List<PublicRoomSummary>,
  onNameChanged: (String) -> Unit,
  onAvatarSelected: (Int) -> Unit,
  onCreateRoom: () -> Unit,
  onJoinRoom: (String) -> Unit,
  onRefreshPublic: () -> Unit,
) {
  val copy = spyCopy(uiLang)
  var joinCodeInput by remember { mutableStateOf("") }

  LazyColumn(
    modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    item { Spacer(modifier = Modifier.height(4.dp)) }

    item {
      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
          text = copy.heroTitle,
          style = MaterialTheme.typography.headlineMedium,
          color = TextPrimary,
          fontWeight = FontWeight.Bold,
        )
        Text(
          text = copy.heroSub,
          style = MaterialTheme.typography.bodyMedium,
          color = TextSecondary,
        )
      }
    }

    // Profile + Create / Join Card
    item {
      Surface(
        color = SurfaceCard,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
          OutlinedTextField(
            value = playerName,
            onValueChange = onNameChanged,
            singleLine = true,
            label = { Text(copy.codenameLabel) },
            colors = spyTextFieldColors(),
            modifier = Modifier.fillMaxWidth(),
          )

          FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            AVATAR_OPTIONS.forEach { av ->
              val selected = avatarId == av.id
              Box(
                modifier =
                  Modifier.size(width = 52.dp, height = 38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (selected) av.accent else av.accent.copy(alpha = 0.55f))
                    .border(
                      width = if (selected) 2.dp else 1.dp,
                      color = if (selected) Color.White else BorderHairline,
                      shape = RoundedCornerShape(10.dp),
                    )
                    .clickable { onAvatarSelected(av.id) },
                contentAlignment = Alignment.Center,
              ) {
                Text(
                  text = av.code,
                  style = MaterialTheme.typography.labelSmall,
                  color = ArenaCanvas,
                  fontWeight = FontWeight.Bold,
                )
              }
            }
          }

          Button(
            onClick = onCreateRoom,
            enabled = isConnected,
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
            modifier = Modifier.fillMaxWidth().height(48.dp),
          ) {
            Icon(Icons.Rounded.Add, contentDescription = null)
            Spacer(modifier = Modifier.width(6.dp))
            Text(copy.createRoomBtn, fontWeight = FontWeight.Bold)
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
          ) {
            OutlinedTextField(
              value = joinCodeInput,
              onValueChange = {
                joinCodeInput = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(8)
              },
              singleLine = true,
              placeholder = { Text(copy.joinCodePlaceholder) },
              colors = spyTextFieldColors(),
              modifier = Modifier.weight(1f),
            )
            OutlinedButton(
              onClick = { onJoinRoom(joinCodeInput) },
              enabled = isConnected,
              shape = RoundedCornerShape(12.dp),
              border = androidx.compose.foundation.BorderStroke(1.dp, ChampionshipGold.copy(alpha = 0.6f)),
              modifier = Modifier.height(54.dp),
            ) {
              Text(copy.joinRoomBtn, color = ChampionshipGold, fontWeight = FontWeight.SemiBold)
            }
          }
        }
      }
    }

    // Live Public Rooms
    item {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        Text(
          text = copy.publicRoomsTitle,
          style = MaterialTheme.typography.titleLarge,
          color = TextPrimary,
        )
        IconButton(onClick = onRefreshPublic) {
          Icon(Icons.Rounded.Refresh, contentDescription = "Refresh", tint = ChampionshipGold)
        }
      }
    }

    if (publicRooms.isEmpty()) {
      item {
        Surface(
          color = SurfaceCard,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(14.dp)),
        ) {
          Text(
            text = copy.noPublicRooms,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary,
            modifier = Modifier.padding(16.dp),
          )
        }
      }
    } else {
      items(publicRooms.size) { idx ->
        val r = publicRooms[idx]
        val open = r.phase == GamePhase.LOBBY && r.playerCount < r.maxPlayers
        Surface(
          color = SurfaceCard,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(14.dp)),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = "${r.roomCode} · ${r.hostName}",
                style = MaterialTheme.typography.titleMedium,
                color = ChampionshipGold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
              Text(
                text =
                  "${r.playerCount}/${r.maxPlayers} · ${
                    if (uiLang == GameLanguage.BN) r.category.labelBn else r.category.labelEn
                  }",
                style = MaterialTheme.typography.bodyMedium,
                color = TextSecondary,
              )
            }
            Button(
              onClick = { onJoinRoom(r.roomCode) },
              enabled = open,
              shape = RoundedCornerShape(10.dp),
              colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
            ) {
              Text(
                text = if (open) copy.joinRoomBtn else r.phase.name,
                fontWeight = FontWeight.Bold,
              )
            }
          }
        }
      }
    }

    // Three Roles Guide
    item {
      Text(
        text = copy.howToPlayTitle,
        style = MaterialTheme.typography.titleLarge,
        color = TextPrimary,
      )
    }

    item {
      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        RoleGuideCard("Agent", copy.roleAgentDesc, EmeraldAction)
        RoleGuideCard("Undercover Spy", copy.roleUndercoverDesc, ChampionshipGold)
        RoleGuideCard("Mr. White", copy.roleMrWhiteDesc, PorcelainWhite)
      }
    }

    item { Spacer(modifier = Modifier.height(20.dp)) }
  }
}

@Composable
private fun RoleGuideCard(title: String, desc: String, accent: Color) {
  Surface(
    color = SurfaceCard,
    shape = RoundedCornerShape(14.dp),
    modifier = Modifier.fillMaxWidth().border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp)),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
      Text(title, style = MaterialTheme.typography.titleMedium, color = accent, fontWeight = FontWeight.Bold)
      Text(desc, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
    }
  }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun LobbyScreen(
  room: RoomStateView,
  uiLang: GameLanguage,
  onCopyCode: () -> Unit,
  onUpdateSettings: (RoomSettings) -> Unit,
  onToggleReady: () -> Unit,
  onAddBot: () -> Unit,
  onRemoveBot: (String) -> Unit,
  onStartGame: () -> Unit,
  onLeaveRoom: () -> Unit,
  onSendChat: (String) -> Unit,
) {
  val copy = spyCopy(uiLang)
  val me = room.players.firstOrNull { it.playerId == room.myPlayerId }
  val isHost = me?.isHost == true
  var chatInput by remember { mutableStateOf("") }

  LazyColumn(
    modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
    verticalArrangement = Arrangement.spacedBy(14.dp),
  ) {
    item { Spacer(modifier = Modifier.height(4.dp)) }

    // Room Header Card
    item {
      Surface(
        color = SurfaceCard,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column {
              Text(
                text = "ROOM CODE (${room.players.size}/${room.settings.maxPlayers})",
                style = MaterialTheme.typography.labelSmall,
                color = TextSecondary,
              )
              Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable(onClick = onCopyCode),
              ) {
                Text(
                  text = room.roomCode,
                  fontSize = 26.sp,
                  fontWeight = FontWeight.Bold,
                  color = ChampionshipGold,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Icon(
                  Icons.Rounded.ContentCopy,
                  contentDescription = "Copy Code",
                  tint = TextSecondary,
                  modifier = Modifier.size(18.dp),
                )
              }
            }

            OutlinedButton(
              onClick = onLeaveRoom,
              shape = RoundedCornerShape(10.dp),
              border = androidx.compose.foundation.BorderStroke(1.dp, BorderHairline),
            ) {
              Icon(
                Icons.AutoMirrored.Rounded.ExitToApp,
                contentDescription = null,
                tint = CrimsonDanger,
                modifier = Modifier.size(16.dp),
              )
              Spacer(modifier = Modifier.width(4.dp))
              Text(copy.leaveRoomBtn, color = TextPrimary, style = MaterialTheme.typography.labelMedium)
            }
          }

          if (!isHost) {
            Button(
              onClick = onToggleReady,
              shape = RoundedCornerShape(10.dp),
              colors =
                ButtonDefaults.buttonColors(
                  containerColor = if (me?.ready == true) EmeraldAction else SurfaceCardAlt,
                  contentColor = if (me?.ready == true) ArenaCanvas else TextPrimary,
                ),
              modifier = Modifier.fillMaxWidth(),
            ) {
              Text(if (me?.ready == true) "Ready" else "Mark Ready", fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }

    // Squad Roster + Add Bot + Start
    item {
      Surface(
        color = SurfaceCard,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(
              text = "Squad Roster (${room.players.size}/${room.settings.maxPlayers})",
              style = MaterialTheme.typography.titleMedium,
              color = TextPrimary,
            )
            if (isHost && room.players.size < room.settings.maxPlayers) {
              OutlinedButton(
                onClick = onAddBot,
                shape = RoundedCornerShape(10.dp),
                border = androidx.compose.foundation.BorderStroke(1.dp, ChampionshipGold.copy(alpha = 0.5f)),
              ) {
                Icon(Icons.Rounded.PersonAdd, contentDescription = null, tint = ChampionshipGold, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text(copy.addBotBtn, color = ChampionshipGold, style = MaterialTheme.typography.labelMedium)
              }
            }
          }

          room.players.forEach { p ->
            PlayerRowCard(
              player = p,
              isMe = p.playerId == room.myPlayerId,
              trailing = {
                if (isHost && p.isBot) {
                  IconButton(onClick = { onRemoveBot(p.playerId) }) {
                    Icon(Icons.Rounded.Delete, contentDescription = "Remove bot", tint = CrimsonDanger)
                  }
                }
              },
            )
          }

          if (isHost) {
            if (room.players.size < 3) {
              Text(copy.needPlayersHint, style = MaterialTheme.typography.labelMedium, color = ChampionshipGold)
            }
            Button(
              onClick = onStartGame,
              enabled = room.players.size >= 3,
              shape = RoundedCornerShape(12.dp),
              colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
              modifier = Modifier.fillMaxWidth().height(48.dp),
            ) {
              Icon(Icons.Rounded.PlayArrow, contentDescription = null)
              Spacer(modifier = Modifier.width(6.dp))
              Text(copy.startMatchBtn, fontWeight = FontWeight.Bold)
            }
          }
        }
      }
    }

    // Mission Rules Card
    item {
      Surface(
        color = SurfaceCard,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
      ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
          Text("Mission Rules", style = MaterialTheme.typography.titleMedium, color = TextPrimary)

          Text("Word Language", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GameLanguage.entries.forEach { lang ->
              val active = room.settings.language == lang
              OutlinedButton(
                onClick = { if (isHost) onUpdateSettings(room.settings.copy(language = lang)) },
                enabled = isHost,
                shape = RoundedCornerShape(10.dp),
                colors =
                  ButtonDefaults.outlinedButtonColors(
                    containerColor = if (active) ChampionshipGold else ArenaCanvas,
                    contentColor = if (active) ArenaCanvas else TextPrimary,
                  ),
                modifier = Modifier.weight(1f),
              ) {
                Text(if (lang == GameLanguage.EN) "English" else "বাংলা", fontWeight = FontWeight.SemiBold)
              }
            }
          }

          Text("Word Pack", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
          FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
          ) {
            WordCategory.entries.forEach { cat ->
              val selected = room.settings.category == cat
              Box(
                modifier =
                  Modifier.clip(RoundedCornerShape(8.dp))
                    .background(if (selected) ChampionshipGold else ArenaCanvas)
                    .border(1.dp, if (selected) ChampionshipGold else BorderHairline, RoundedCornerShape(8.dp))
                    .clickable(enabled = isHost) {
                      onUpdateSettings(room.settings.copy(category = cat))
                    }
                    .padding(horizontal = 10.dp, vertical = 7.dp),
              ) {
                Text(
                  text = if (room.settings.language == GameLanguage.BN) cat.labelBn else cat.labelEn,
                  style = MaterialTheme.typography.labelMedium,
                  color = if (selected) ArenaCanvas else TextPrimary,
                  fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                )
              }
            }
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text("Enable Mr. White", style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
              Text("Blank card role for 4+ players", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            }
            Switch(
              checked = room.settings.mrWhiteEnabled,
              enabled = isHost,
              onCheckedChange = { onUpdateSettings(room.settings.copy(mrWhiteEnabled = it)) },
              colors = SwitchDefaults.colors(checkedThumbColor = ArenaCanvas, checkedTrackColor = ChampionshipGold),
            )
          }
        }
      }
    }

    // Lobby Chat
    item {
      ChatPanel(
        title = "Lobby Briefing Chat",
        room = room,
        chatInput = chatInput,
        placeholder = copy.chatPlaceholder,
        onInputChanged = { chatInput = it },
        onSend = {
          onSendChat(chatInput)
          chatInput = ""
        },
      )
    }

    item { Spacer(modifier = Modifier.height(20.dp)) }
  }
}

@Composable
private fun ArenaScreen(
  room: RoomStateView,
  uiLang: GameLanguage,
  secondsLeft: Int,
  liveReaction: LiveReaction?,
  onMarkWordSeen: () -> Unit,
  onSubmitClue: (String) -> Unit,
  onCastVote: (String) -> Unit,
  onSubmitMrWhiteGuess: (String) -> Unit,
  onNextRound: () -> Unit,
  onLeaveRoom: () -> Unit,
  onSendChat: (String) -> Unit,
  onSendReaction: (String) -> Unit,
) {
  val copy = spyCopy(uiLang)
  val me = room.players.firstOrNull { it.playerId == room.myPlayerId }
  val isHost = me?.isHost == true
  val isMyTurn = room.phase == GamePhase.CLUE_ROUND && room.currentTurnPlayerId == room.myPlayerId
  val activeSpeaker = room.players.firstOrNull { it.playerId == room.currentTurnPlayerId }

  var clueInput by remember { mutableStateOf("") }
  var guessInput by remember { mutableStateOf("") }
  var chatInput by remember { mutableStateOf("") }

  val peekInteraction = remember { MutableInteractionSource() }
  val isPeeking by peekInteraction.collectIsPressedAsState()

  val secretDisplay =
    if (room.myRole == SpyRole.MR_WHITE) "??? (Mr. White — Bluff!)" else (room.myWord ?: "Classified")

  LazyColumn(
    modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
    verticalArrangement = Arrangement.spacedBy(12.dp),
  ) {
    item { Spacer(modifier = Modifier.height(4.dp)) }

    // Tactical HUD
    item {
      Surface(
        color = SurfaceCard,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(14.dp)),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Column {
            Text(
              text = "ROOM ${room.roomCode} · R${room.roundNumber}.${room.subRound}",
              style = MaterialTheme.typography.labelSmall,
              color = ChampionshipGold,
            )
            Text(
              text = "${room.players.count { it.alive }} Alive · ${if (secondsLeft > 0) "${secondsLeft}s" else room.phase.name}",
              style = MaterialTheme.typography.labelMedium,
              color = TextSecondary,
            )
          }

          Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (room.phase != GamePhase.ROUND_OVER && room.myRole != null) {
              Button(
                onClick = {},
                interactionSource = peekInteraction,
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = ArenaCanvas, contentColor = ChampionshipGold),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 10.dp, vertical = 6.dp),
              ) {
                Icon(Icons.Rounded.Visibility, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text(if (isPeeking) secretDisplay else "Hold Word", style = MaterialTheme.typography.labelMedium)
              }
            }
            IconButton(onClick = onLeaveRoom) {
              Icon(Icons.AutoMirrored.Rounded.ExitToApp, contentDescription = "Leave", tint = CrimsonDanger)
            }
          }
        }
      }
    }

    if (liveReaction != null) {
      item {
        Surface(
          color = SurfaceCardAlt,
          shape = RoundedCornerShape(10.dp),
          modifier = Modifier.border(1.dp, ChampionshipGold.copy(alpha = 0.45f), RoundedCornerShape(10.dp)),
        ) {
          Text(
            text = "${liveReaction.emoji} ${liveReaction.playerName}",
            style = MaterialTheme.typography.labelMedium,
            color = TextPrimary,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
          )
        }
      }
    }

    // Phase-Specific Action Card
    item {
      when (room.phase) {
        GamePhase.ROLE_REVEAL -> {
          Surface(
            color = SurfaceCard,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, ChampionshipGold.copy(alpha = 0.4f), RoundedCornerShape(16.dp)),
          ) {
            Column(
              modifier = Modifier.padding(18.dp),
              horizontalAlignment = Alignment.CenterHorizontally,
              verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
              Text(copy.holdRevealTitle, style = MaterialTheme.typography.titleLarge, color = TextPrimary)
              Text(copy.holdRevealHint, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
              Box(
                modifier =
                  Modifier.fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(ArenaCanvas)
                    .border(1.dp, BorderHairline, RoundedCornerShape(12.dp))
                    .padding(vertical = 22.dp, horizontal = 14.dp),
                contentAlignment = Alignment.Center,
              ) {
                Text(
                  text = if (isPeeking) secretDisplay else "[ CLASSIFIED — HOLD BELOW ]",
                  fontSize = if (isPeeking) 24.sp else 14.sp,
                  fontWeight = FontWeight.Bold,
                  color = if (isPeeking) ChampionshipGold else TextMuted,
                )
              }
              Button(
                onClick = {},
                interactionSource = peekInteraction,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = ArenaCanvas, contentColor = ChampionshipGold),
                modifier = Modifier.fillMaxWidth().height(48.dp).border(1.dp, ChampionshipGold.copy(alpha = 0.5f), RoundedCornerShape(12.dp)),
              ) {
                Text(copy.holdToPeekBtn, fontWeight = FontWeight.Bold)
              }
              Button(
                onClick = onMarkWordSeen,
                enabled = me?.hasSeenWord != true,
                shape = RoundedCornerShape(12.dp),
                colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
                modifier = Modifier.fillMaxWidth().height(48.dp),
              ) {
                Text(
                  text = if (me?.hasSeenWord == true) copy.waitingOthers else copy.confirmReadyBtn,
                  fontWeight = FontWeight.Bold,
                )
              }
            }
          }
        }

        GamePhase.CLUE_ROUND -> {
          Surface(
            color = SurfaceCard,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, ChampionshipGold.copy(alpha = 0.45f), RoundedCornerShape(16.dp)),
          ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
              Text("${copy.cluePhaseTitle} (${secondsLeft}s)", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
              if (isMyTurn) {
                Text(copy.yourTurnClue, style = MaterialTheme.typography.bodyMedium, color = ChampionshipGold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                  OutlinedTextField(
                    value = clueInput,
                    onValueChange = { clueInput = it.take(40) },
                    singleLine = true,
                    placeholder = { Text("1–3 word clue") },
                    colors = spyTextFieldColors(),
                    modifier = Modifier.weight(1f),
                  )
                  Button(
                    onClick = {
                      onSubmitClue(clueInput)
                      clueInput = ""
                    },
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
                    modifier = Modifier.height(52.dp),
                  ) {
                    Text(copy.sendClueBtn, fontWeight = FontWeight.Bold)
                  }
                }
              } else {
                Text(
                  text = "${copy.waitingClueFrom} ${activeSpeaker?.playerName ?: "..."}",
                  style = MaterialTheme.typography.bodyLarge,
                  color = TextSecondary,
                )
              }
            }
          }
        }

        GamePhase.DISCUSSION_VOTE -> {
          Surface(
            color = SurfaceCard,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
          ) {
            Row(
              modifier = Modifier.fillMaxWidth().padding(16.dp),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(copy.votePhaseTitle, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                Text(copy.voteHint, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
              }
              if (me?.alive == true) {
                val skipped = room.myVoteTargetId == "SKIP"
                OutlinedButton(
                  onClick = { onCastVote("SKIP") },
                  shape = RoundedCornerShape(10.dp),
                  colors =
                    ButtonDefaults.outlinedButtonColors(
                      containerColor = if (skipped) ChampionshipGold else ArenaCanvas,
                      contentColor = if (skipped) ArenaCanvas else TextPrimary,
                    ),
                ) {
                  val skipCount = room.voteCounts["SKIP"] ?: 0
                  Text("${copy.skipVoteBtn}${if (skipCount > 0) " ($skipCount)" else ""}", fontWeight = FontWeight.SemiBold)
                }
              }
            }
          }
        }

        GamePhase.MR_WHITE_GUESS -> {
          Surface(
            color = SurfaceCard,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, CrimsonDanger.copy(alpha = 0.6f), RoundedCornerShape(16.dp)),
          ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
              Text(copy.mrWhiteGuessTitle, style = MaterialTheme.typography.titleLarge, color = ChampionshipGold)
              Text(copy.mrWhiteGuessSub, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
              if (room.mrWhitePlayerId == room.myPlayerId) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  OutlinedTextField(
                    value = guessInput,
                    onValueChange = { guessInput = it.take(60) },
                    singleLine = true,
                    placeholder = { Text("Secret word") },
                    colors = spyTextFieldColors(),
                    modifier = Modifier.weight(1f),
                  )
                  Button(
                    onClick = {
                      onSubmitMrWhiteGuess(guessInput)
                      guessInput = ""
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
                    modifier = Modifier.height(52.dp),
                  ) {
                    Text(copy.submitGuessBtn, fontWeight = FontWeight.Bold)
                  }
                }
              } else {
                Text("Waiting for Mr. White's guess (${secondsLeft}s)...", color = ChampionshipGold)
              }
            }
          }
        }

        GamePhase.ROUND_OVER -> {
          Surface(
            color = SurfaceCard,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth().border(1.dp, ChampionshipGold.copy(alpha = 0.5f), RoundedCornerShape(16.dp)),
          ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
              val title =
                when (room.winner) {
                  WinningFaction.AGENTS -> "Agents Victory"
                  WinningFaction.MR_WHITE -> "Mr. White Stolen Victory"
                  else -> "Undercover Victory"
                }
              Text(title, style = MaterialTheme.typography.headlineMedium, color = ChampionshipGold)
              room.winReason?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = TextSecondary) }
              Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Surface(color = ArenaCanvas, shape = RoundedCornerShape(10.dp), modifier = Modifier.weight(1f)) {
                  Column(modifier = Modifier.padding(12.dp)) {
                    Text("Secret Word", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                    Text(room.secretWord ?: "-", style = MaterialTheme.typography.titleMedium, color = EmeraldAction)
                  }
                }
                Surface(color = ArenaCanvas, shape = RoundedCornerShape(10.dp), modifier = Modifier.weight(1f)) {
                  Column(modifier = Modifier.padding(12.dp)) {
                    Text("Spy Word", style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                    Text(room.undercoverWord ?: "-", style = MaterialTheme.typography.titleMedium, color = ChampionshipGold)
                  }
                }
              }
              if (isHost) {
                Button(
                  onClick = onNextRound,
                  shape = RoundedCornerShape(12.dp),
                  colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
                  modifier = Modifier.fillMaxWidth().height(48.dp),
                ) {
                  Icon(Icons.Rounded.Replay, contentDescription = null)
                  Spacer(modifier = Modifier.width(6.dp))
                  Text(copy.nextRoundBtn, fontWeight = FontWeight.Bold)
                }
              }
            }
          }
        }

        GamePhase.LOBBY -> {}
      }
    }

    // Player Roster / Voting List
    if (room.phase != GamePhase.ROLE_REVEAL) {
      items(room.players.size) { idx ->
        val p = room.players[idx]
        val canVote =
          room.phase == GamePhase.DISCUSSION_VOTE &&
            me?.alive == true &&
            p.alive &&
            p.playerId != room.myPlayerId
        val votes = room.voteCounts[p.playerId] ?: 0
        val latestClue = room.clues.lastOrNull { it.playerId == p.playerId && it.round == room.subRound }
        val iVotedFor = room.myVoteTargetId == p.playerId

        Surface(
          color = if (!p.alive) ArenaCanvasElevated else SurfaceCard,
          shape = RoundedCornerShape(14.dp),
          modifier =
            Modifier.fillMaxWidth()
              .border(
                width = 1.dp,
                color =
                  when {
                    iVotedFor -> ChampionshipGold
                    room.phase == GamePhase.CLUE_ROUND && room.currentTurnPlayerId == p.playerId -> ChampionshipGold.copy(alpha = 0.6f)
                    else -> BorderHairline
                  },
                shape = RoundedCornerShape(14.dp),
              )
              .clickable(enabled = canVote) { onCastVote(p.playerId) },
        ) {
          Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            PlayerRowCard(
              player = p,
              isMe = p.playerId == room.myPlayerId,
              trailing = {
                if (room.phase == GamePhase.DISCUSSION_VOTE && p.alive) {
                  Column(horizontalAlignment = Alignment.End) {
                    Text("$votes votes", style = MaterialTheme.typography.titleMedium, color = ChampionshipGold)
                    if (canVote) {
                      Text(
                        text = if (iVotedFor) "Voted" else "Tap to vote",
                        style = MaterialTheme.typography.labelSmall,
                        color = TextSecondary,
                      )
                    }
                  }
                }
              },
            )
            if (latestClue != null) {
              HorizontalDivider(color = BorderHairline)
              Text(
                text = "Clue: \"${latestClue.text}\"",
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary,
              )
            }
          }
        }
      }

      // Reaction Bar + Chat
      item {
        Surface(
          color = SurfaceCard,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(14.dp)),
        ) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(12.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
          ) {
            listOf("👀", "🎯", "🤨", "🔥", "💀").forEach { emoji ->
              Box(
                modifier =
                  Modifier.size(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(ArenaCanvas)
                    .border(1.dp, BorderHairline, RoundedCornerShape(10.dp))
                    .clickable { onSendReaction(emoji) },
                contentAlignment = Alignment.Center,
              ) {
                Text(emoji, fontSize = 18.sp)
              }
            }
          }
        }
      }

      item {
        ChatPanel(
          title = "Table Discussion",
          room = room,
          chatInput = chatInput,
          placeholder = copy.chatPlaceholder,
          onInputChanged = { chatInput = it },
          onSend = {
            onSendChat(chatInput)
            chatInput = ""
          },
        )
      }
    }

    item { Spacer(modifier = Modifier.height(20.dp)) }
  }
}

@Composable
private fun PlayerRowCard(
  player: RoomPlayerView,
  isMe: Boolean,
  trailing: @Composable () -> Unit = {},
) {
  val av = AVATAR_OPTIONS[player.avatarId % AVATAR_OPTIONS.size]
  Row(
    modifier = Modifier.fillMaxWidth(),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
      Box(
        modifier = Modifier.size(38.dp).clip(RoundedCornerShape(10.dp)).background(av.accent),
        contentAlignment = Alignment.Center,
      ) {
        if (player.isBot) {
          Icon(Icons.Rounded.SmartToy, contentDescription = "Bot", tint = ArenaCanvas, modifier = Modifier.size(20.dp))
        } else {
          Text(av.code, style = MaterialTheme.typography.labelSmall, color = ArenaCanvas, fontWeight = FontWeight.Bold)
        }
      }
      Spacer(modifier = Modifier.width(10.dp))
      Column {
        Text(
          text = "${player.playerName}${if (isMe) " (You)" else ""}",
          style = MaterialTheme.typography.titleMedium,
          color = if (player.alive) TextPrimary else TextMuted,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        val roleSuffix = if (player.role != null) " · ${player.role.name}" else ""
        val stateLabel =
          when {
            !player.alive -> "Eliminated$roleSuffix"
            player.isHost -> "Host · ${player.score} pts$roleSuffix"
            player.isBot -> "Bot · ${player.score} pts$roleSuffix"
            else -> "Agent · ${player.score} pts$roleSuffix"
          }
        Text(stateLabel, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
      }
    }
    trailing()
  }
}

@Composable
private fun ChatPanel(
  title: String,
  room: RoomStateView,
  chatInput: String,
  placeholder: String,
  onInputChanged: (String) -> Unit,
  onSend: () -> Unit,
) {
  Surface(
    color = SurfaceCard,
    shape = RoundedCornerShape(16.dp),
    modifier = Modifier.fillMaxWidth().border(1.dp, BorderHairline, RoundedCornerShape(16.dp)),
  ) {
    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
      room.chat.takeLast(8).forEach { c ->
        if (c.isSystem) {
          Text(c.text, style = MaterialTheme.typography.labelMedium, color = TextSecondary)
        } else {
          Text(
            text = "${c.senderName}: ${c.text}",
            style = MaterialTheme.typography.bodyMedium,
            color = TextPrimary,
          )
        }
      }
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
          value = chatInput,
          onValueChange = { onInputChanged(it.take(180)) },
          singleLine = true,
          placeholder = { Text(placeholder) },
          colors = spyTextFieldColors(),
          modifier = Modifier.weight(1f),
        )
        Button(
          onClick = onSend,
          shape = RoundedCornerShape(10.dp),
          colors = ButtonDefaults.buttonColors(containerColor = ChampionshipGold, contentColor = ArenaCanvas),
          modifier = Modifier.height(52.dp),
        ) {
          Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "Send")
        }
      }
    }
  }
}

@Composable
private fun spyTextFieldColors() =
  OutlinedTextFieldDefaults.colors(
    focusedBorderColor = ChampionshipGold,
    unfocusedBorderColor = BorderHairline,
    focusedTextColor = TextPrimary,
    unfocusedTextColor = TextPrimary,
    focusedLabelColor = ChampionshipGold,
    unfocusedLabelColor = TextSecondary,
    cursorColor = ChampionshipGold,
  )

private fun copyToClipboard(context: Context, text: String) {
  val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
  clipboard.setPrimaryClip(ClipData.newPlainText("ShadowWord Room Code", text))
}
