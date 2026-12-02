package com.vipra.connect.presentation.components

import androidx.compose.animation.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.vipra.connect.domain.model.MasterDataItem

// ─── VIPRA Design Tokens ──────────────────────────────────────────────────────
object VipraTheme {
    val Purple     = Color(0xFF7C3AED)
    val PurpleDeep = Color(0xFF4C1D95)
    val Orange     = Color(0xFFF97316)
    val Background = Color(0xFF0F0A1E)
    val Surface    = Color(0xFF1A1033)
    val SurfaceAlt = Color(0xFF231545)
    val TextPrimary   = Color(0xFFFFFFFF)
    val TextSecondary = Color(0xFFB4A8CC)
    val TextMuted     = Color(0xFF7B6FA0)
    val Error      = Color(0xFFEF4444)
    val Success    = Color(0xFF10B981)
    val Warning    = Color(0xFFF59E0B)
    val Border     = Color(0xFF2D1F4E)
    val BorderFocus= Color(0xFF7C3AED)
}

// ─────────────────────────────────────────────────────────────────────────────
// VipraTextField — branded text input
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun VipraTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    required: Boolean = false,
    error: String? = null,
    singleLine: Boolean = true,
    maxLines: Int = 1,
    keyboardType: KeyboardType = KeyboardType.Text,
    capitalization: KeyboardCapitalization = KeyboardCapitalization.Words,
    imeAction: ImeAction = ImeAction.Next,
    onImeAction: () -> Unit = {},
    readOnly: Boolean = false,
    leadingIcon: String? = null,
    trailingContent: @Composable (() -> Unit)? = null,
) {
    Column(modifier = modifier) {
        Row {
            Text(
                label + if (required) " *" else "",
                color = if (error != null) VipraTheme.Error else VipraTheme.TextSecondary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.padding(bottom = 6.dp),
            )
        }
        OutlinedTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.fillMaxWidth(),
            placeholder = {
                Text(placeholder, color = VipraTheme.TextMuted.copy(alpha = 0.6f), fontSize = 15.sp)
            },
            leadingIcon = leadingIcon?.let { icon ->
                { Text(icon, fontSize = 18.sp, modifier = Modifier.padding(start = 4.dp)) }
            },
            trailingIcon = trailingContent,
            singleLine = singleLine,
            maxLines = maxLines,
            readOnly = readOnly,
            keyboardOptions = KeyboardOptions(
                keyboardType = keyboardType,
                capitalization = capitalization,
                imeAction = imeAction,
            ),
            keyboardActions = KeyboardActions(
                onDone = { onImeAction() },
                onNext = { onImeAction() },
            ),
            shape = RoundedCornerShape(12.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = if (error != null) VipraTheme.Error else VipraTheme.BorderFocus,
                unfocusedBorderColor = if (error != null) VipraTheme.Error.copy(0.5f) else VipraTheme.Border,
                focusedTextColor = VipraTheme.TextPrimary,
                unfocusedTextColor = VipraTheme.TextPrimary,
                cursorColor = VipraTheme.Purple,
                focusedContainerColor = VipraTheme.Surface,
                unfocusedContainerColor = VipraTheme.Surface,
                errorContainerColor = VipraTheme.Surface,
            ),
            isError = error != null,
        )
        AnimatedVisibility(error != null) {
            Text(
                error ?: "",
                color = VipraTheme.Error,
                fontSize = 12.sp,
                modifier = Modifier.padding(top = 4.dp, start = 4.dp),
            )
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// VipraDropdown — searchable master-data dropdown
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun VipraDropdown(
    label: String,
    selectedItem: MasterDataItem?,
    items: List<MasterDataItem>,
    onItemSelected: (MasterDataItem) -> Unit,
    modifier: Modifier = Modifier,
    required: Boolean = false,
    error: String? = null,
    placeholder: String = "Select…",
    enabled: Boolean = true,
) {
    var showDialog by remember { mutableStateOf(false) }

    Column(modifier = modifier) {
        Text(
            label + if (required) " *" else "",
            color = if (error != null) VipraTheme.Error else VipraTheme.TextSecondary,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.padding(bottom = 6.dp),
        )

        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .border(
                    width = 1.dp,
                    color = when {
                        !enabled -> VipraTheme.Border.copy(0.3f)
                        error != null -> VipraTheme.Error.copy(0.5f)
                        else -> VipraTheme.Border
                    },
                    shape = RoundedCornerShape(12.dp),
                )
                .clickable(enabled = enabled) { showDialog = true },
            color = VipraTheme.Surface.copy(if (enabled) 1f else 0.5f),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    selectedItem?.name ?: placeholder,
                    color = if (selectedItem != null) VipraTheme.TextPrimary else VipraTheme.TextMuted.copy(0.6f),
                    fontSize = 15.sp,
                    modifier = Modifier.weight(1f),
                )
                Text("▾", color = VipraTheme.TextMuted, fontSize = 14.sp)
            }
        }

        AnimatedVisibility(error != null) {
            Text(
                error ?: "",
                color = VipraTheme.Error,
                fontSize = 12.sp,
                modifier = Modifier.padding(top = 4.dp, start = 4.dp),
            )
        }
    }

    if (showDialog) {
        SearchablePickerDialog(
            title = label,
            items = items,
            selectedItem = selectedItem,
            onItemSelected = {
                onItemSelected(it)
                showDialog = false
            },
            onDismiss = { showDialog = false },
        )
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// SearchablePickerDialog — full-screen searchable list
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun SearchablePickerDialog(
    title: String,
    items: List<MasterDataItem>,
    selectedItem: MasterDataItem?,
    onItemSelected: (MasterDataItem) -> Unit,
    onDismiss: () -> Unit,
) {
    var query by remember { mutableStateOf("") }
    val filtered = remember(query, items) {
        if (query.isBlank()) items
        else items.filter { it.name.contains(query, ignoreCase = true) }
    }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.85f),
            shape = RoundedCornerShape(20.dp),
            color = VipraTheme.Surface,
        ) {
            Column(Modifier.padding(16.dp)) {
                // Header
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(title, color = VipraTheme.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                    IconButton(onClick = onDismiss) {
                        Text("✕", color = VipraTheme.TextMuted, fontSize = 16.sp)
                    }
                }
                Spacer(Modifier.height(8.dp))

                // Search bar
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Search…", color = VipraTheme.TextMuted.copy(0.5f)) },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = VipraTheme.Purple,
                        unfocusedBorderColor = VipraTheme.Border,
                        focusedTextColor = VipraTheme.TextPrimary,
                        unfocusedTextColor = VipraTheme.TextPrimary,
                        cursorColor = VipraTheme.Purple,
                        focusedContainerColor = VipraTheme.SurfaceAlt,
                        unfocusedContainerColor = VipraTheme.SurfaceAlt,
                    ),
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None),
                )
                Spacer(Modifier.height(8.dp))

                if (filtered.isEmpty()) {
                    Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
                        Text("No results for \"$query\"", color = VipraTheme.TextMuted, fontSize = 14.sp)
                    }
                } else {
                    // Results list
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState()),
                    ) {
                        filtered.forEach { item ->
                            val isSelected = item.id == selectedItem?.id
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 2.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable { onItemSelected(item) },
                                color = if (isSelected) VipraTheme.Purple.copy(0.2f) else Color.Transparent,
                            ) {
                                Row(
                                    Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        item.name,
                                        color = if (isSelected) VipraTheme.Purple else VipraTheme.TextPrimary,
                                        fontSize = 15.sp,
                                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                                        modifier = Modifier.weight(1f),
                                    )
                                    if (isSelected) Text("✓", color = VipraTheme.Purple, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// VipraRadioGroup — for Gender, WorkStatus, etc.
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun <T : Enum<T>> VipraRadioGroup(
    label: String,
    options: List<Pair<T, String>>,   // enum value → display label
    selected: T?,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
    required: Boolean = false,
    columns: Int = 2,
) {
    Column(modifier = modifier) {
        Text(
            label + if (required) " *" else "",
            color = VipraTheme.TextSecondary,
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            modifier = Modifier.padding(bottom = 8.dp),
        )
        // Grid layout
        val rows = (options.size + columns - 1) / columns
        repeat(rows) { rowIdx ->
            Row(
                modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                repeat(columns) { colIdx ->
                    val optionIdx = rowIdx * columns + colIdx
                    if (optionIdx < options.size) {
                        val (value, displayLabel) = options[optionIdx]
                        val isSelected = value == selected
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .border(
                                    1.dp,
                                    if (isSelected) VipraTheme.Purple else VipraTheme.Border,
                                    RoundedCornerShape(10.dp),
                                )
                                .clickable { onSelect(value) },
                            color = if (isSelected) VipraTheme.Purple.copy(0.15f) else VipraTheme.Surface,
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                RadioButton(
                                    selected = isSelected,
                                    onClick = { onSelect(value) },
                                    colors = RadioButtonDefaults.colors(
                                        selectedColor = VipraTheme.Purple,
                                        unselectedColor = VipraTheme.TextMuted,
                                    ),
                                    modifier = Modifier.size(18.dp),
                                )
                                Text(
                                    displayLabel,
                                    color = if (isSelected) VipraTheme.Purple else VipraTheme.TextPrimary,
                                    fontSize = 13.sp,
                                    fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                                )
                            }
                        }
                    } else {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// VipraToggle — for boolean opt-ins (comms consent, willingness)
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun VipraToggle(
    label: String,
    subtitle: String? = null,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .border(1.dp, VipraTheme.Border, RoundedCornerShape(12.dp))
            .clickable { onCheckedChange(!checked) },
        color = if (checked) VipraTheme.Purple.copy(0.1f) else VipraTheme.Surface,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(label, color = VipraTheme.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                subtitle?.let {
                    Text(it, color = VipraTheme.TextMuted, fontSize = 12.sp, modifier = Modifier.padding(top = 2.dp))
                }
            }
            Switch(
                checked = checked,
                onCheckedChange = onCheckedChange,
                colors = SwitchDefaults.colors(
                    checkedThumbColor = Color.White,
                    checkedTrackColor = VipraTheme.Purple,
                    uncheckedThumbColor = VipraTheme.TextMuted,
                    uncheckedTrackColor = VipraTheme.SurfaceAlt,
                ),
            )
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// VipraChipGroup — multi-select chips (for skills)
// ─────────────────────────────────────────────────────────────────────────────

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun VipraChipGroup(
    label: String,
    chips: List<String>,
    selected: List<String>,
    onToggle: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Text(label, color = VipraTheme.TextSecondary, fontSize = 13.sp, fontWeight = FontWeight.Medium,
            modifier = Modifier.padding(bottom = 8.dp))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            chips.forEach { chip ->
                val isSelected = chip in selected
                Surface(
                    modifier = Modifier
                        .clip(RoundedCornerShape(20.dp))
                        .border(1.dp, if (isSelected) VipraTheme.Purple else VipraTheme.Border, RoundedCornerShape(20.dp))
                        .clickable { onToggle(chip) },
                    color = if (isSelected) VipraTheme.Purple.copy(0.2f) else VipraTheme.Surface,
                ) {
                    Text(
                        chip,
                        color = if (isSelected) VipraTheme.Purple else VipraTheme.TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    )
                }
            }
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// ProgressHeader — step N of 8 with back button
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun RegistrationHeader(
    step: Int,
    totalSteps: Int = 8,
    title: String,
    subtitle: String? = null,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Brush.verticalGradient(listOf(VipraTheme.Background, Color.Transparent)))
            .padding(bottom = 8.dp),
    ) {
        TextButton(onClick = onBack) {
            Text("← Back", color = VipraTheme.Purple, fontSize = 14.sp)
        }
        LinearProgressIndicator(
            progress = { step.toFloat() / totalSteps },
            modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(2.dp)),
            color = VipraTheme.Purple,
            trackColor = VipraTheme.SurfaceAlt,
        )
        Spacer(Modifier.height(6.dp))
        Text("Step $step of $totalSteps", color = VipraTheme.TextMuted, fontSize = 12.sp, modifier = Modifier.padding(start = 4.dp))
        Spacer(Modifier.height(20.dp))
        Text(title, color = VipraTheme.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 4.dp))
        subtitle?.let {
            Text(it, color = VipraTheme.TextSecondary, fontSize = 14.sp, modifier = Modifier.padding(horizontal = 4.dp, vertical = 4.dp))
        }
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// SaveIndicator — subtle "Saved ✓" feedback
// ─────────────────────────────────────────────────────────────────────────────

@Composable
fun SaveIndicator(savedAt: Long?, isSaving: Boolean) {
    AnimatedVisibility(
        visible = isSaving || savedAt != null,
        enter = fadeIn(),
        exit = fadeOut(),
    ) {
        Text(
            if (isSaving) "Saving…" else "✓ Saved",
            color = if (isSaving) VipraTheme.TextMuted else VipraTheme.Success,
            fontSize = 12.sp,
            modifier = Modifier.padding(horizontal = 4.dp),
        )
    }
}
