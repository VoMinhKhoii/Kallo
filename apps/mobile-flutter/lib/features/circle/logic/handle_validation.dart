/// Client-side identity rules: how a display-name draft is sent, and the handle
/// shape `inviteRefFrom` (`circle_deep_links.dart`) lets into a route.
library;

/// Web `HANDLE_MIN_LENGTH`.
const int kHandleMinLength = 3;

/// Web `HANDLE_MAX_LENGTH`.
const int kHandleMaxLength = 20;

/// Web `DISPLAY_NAME_MAX` — the server schema caps at 50 too.
const int kDisplayNameMax = 50;

/// Web `HANDLE_PATTERN`.
final RegExp _handleShape = RegExp(
  '^[a-z0-9_]{$kHandleMinLength,$kHandleMaxLength}\$',
);

/// Whether a lowercase handle matches the shape the server enforces.
bool isValidHandleShape(String normalized) => _handleShape.hasMatch(normalized);

/// A display-name draft as it should be sent: trimmed, and null when empty —
/// an explicit null clears the saved name, whereas omitting the field keeps it.
String? normalizeDisplayName(String raw) {
  final trimmed = raw.trim();
  return trimmed.isEmpty ? null : trimmed;
}
