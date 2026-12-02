package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val ShadowWordColorScheme =
  darkColorScheme(
    primary = ChampionshipGold,
    onPrimary = ArenaCanvas,
    secondary = EmeraldAction,
    onSecondary = ArenaCanvas,
    tertiary = SkyAccent,
    background = ArenaCanvas,
    onBackground = TextPrimary,
    surface = SurfaceCard,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceCardAlt,
    onSurfaceVariant = TextSecondary,
    outline = BorderHairline,
    error = CrimsonDanger,
    onError = TextPrimary,
  )

@Composable
fun MyApplicationTheme(content: @Composable () -> Unit) {
  MaterialTheme(colorScheme = ShadowWordColorScheme, typography = Typography, content = content)
}
