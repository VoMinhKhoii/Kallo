/// Client-side identity rules. `inviteRefFrom` (`circle_deep_links.dart`) lets
/// only the handle shape into a route.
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
