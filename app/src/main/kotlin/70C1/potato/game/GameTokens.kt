package com.example.game.ui

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * 视觉令牌单一真相源。
 * 色值由 scripts/palette_gen.py 生成后粘贴到这里，不要手改单个色值。
 */
object GameColors {
    val bg = Color(0xFF0C0C14)
    val surface1 = Color(0xFF171720)
    val surface2 = Color(0xFF22232E)
    val surface3 = Color(0xFF2F2F3B)
    val surface4 = Color(0xFF3B3C4A)
    val outline = Color(0xFF727380)
    val text = Color(0xFFF4F4FA)
    val textDim = Color(0xFFB6B7BF)
    val primary = Color(0xFF9996FE)
    val primaryPressed = Color(0xFF817BE9)
    val onPrimary = Color(0xFF141218)
    val accent = Color(0xFFD28F21)
    val success = Color(0xFF51BF68)
    val warning = Color(0xFFF5AE39)
    val danger = Color(0xFFEC5B57)
    val scrim = Color(0xCC000000)

    // 游戏专用语义槽
    val hp = Color(0xFFEC5B57)
    val energy = Color(0xFF8FA6FF)
    val xp = Color(0xFF4FD1B5)
    val gold = Color(0xFFF5C142)
    val buff = Color(0xFF5AC8FA)
    val debuff = Color(0xFFB57BFF)

    // 稀有度
    val rarityCommon = Color(0xFF9AA0AE)
    val rarityRare = Color(0xFF4C8DFF)
    val rarityEpic = Color(0xFFB57BFF)
    val rarityLegend = Color(0xFFF5C142)
}

object GameSpacing {
    val xs = 4.dp; val s = 8.dp; val m = 12.dp
    val l = 16.dp; val xl = 24.dp; val xxl = 32.dp
}

object GameRadius {
    val button = 16.dp; val card = 20.dp; val panel = 28.dp
}

object GameMotion {
    const val instant = 80
    const val fast = 140
    const val base = 220
    const val slow = 360
    const val emphasis = 520

    val out: Easing = CubicBezierEasing(0.16f, 1f, 0.30f, 1f)
    val into: Easing = CubicBezierEasing(0.55f, 0f, 0.85f, 0.35f)
    val inOut: Easing = CubicBezierEasing(0.65f, 0f, 0.35f, 1f)
    val backOut: Easing = CubicBezierEasing(0.34f, 1.56f, 0.64f, 1f)
    val step: Easing = CubicBezierEasing(0.9f, 0f, 0.1f, 1f)
}

object GameType {
    val display = androidx.compose.ui.text.TextStyle(
        fontSize = 40.sp, lineHeight = 44.sp,
        fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.5).sp,
    )
    val title = androidx.compose.ui.text.TextStyle(
        fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold,
    )
    val body = androidx.compose.ui.text.TextStyle(
        fontSize = 16.sp, lineHeight = 24.sp, fontWeight = FontWeight.Medium,
    )
    val label = androidx.compose.ui.text.TextStyle(
        fontSize = 13.sp, lineHeight = 18.sp,
        fontWeight = FontWeight.SemiBold, letterSpacing = 0.4.sp,
    )
    /** 数值必须等宽，否则每秒变化会让整行左右抖 */
    val numeric = androidx.compose.ui.text.TextStyle(
        fontSize = 28.sp, lineHeight = 30.sp,
        fontWeight = FontWeight.ExtraBold,
        fontFeatureSettings = "tnum",
    )
}

data class GameTokens(
    val colors: GameColors = GameColors,
    val spacing: GameSpacing = GameSpacing,
    val radius: GameRadius = GameRadius,
    val motion: GameMotion = GameMotion,
    val type: GameType = GameType,
)

val LocalGameTokens = staticCompositionLocalOf { GameTokens() }
