import '../../../shared/widgets/icons/tinted_svg.dart';

abstract final class FilledTabs {
  static void precache() {
    for (final icon in [house, pencilLine, apple, users]) {
      precacheTintedSvg(icon);
    }
  }

  static const house =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="#000" stroke="#000" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2h-3.25v-7.5a1.5 1.5 0 0 0-1.5-1.5h-4.5a1.5 1.5 0 0 0-1.5 1.5V21H5a2 2 0 0 1-2-2z" stroke-width="1.8"/></g></svg>';
  static const pencilLine =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#000" d="M14.82 4.03l5.15 5.15L8.41 20.74a2.82 2.82 0 0 1-1.17.71l-4.35 1.32a1.32 1.32 0 0 1-1.65-1.65l1.32-4.35a2.82 2.82 0 0 1 .7-1.17ZM15.86 2.99l.73-.73a3.64 3.64 0 0 1 5.15 5.15l-.73.73Z"/><path d="M13 21h8" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></svg>';
  static const apple =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="#000" stroke="#000" stroke-linecap="round" stroke-linejoin="round"><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10 3 3 0 0 0 3.648.648 5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21Z" stroke-width="1.65"/><path d="M12 6.528V3a1 1 0 0 1 1-1h0" fill="none" stroke-width="2"/></g></svg>';
  static const users =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="#000" stroke="#000" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2Z" stroke-width="1.8"/><circle cx="9" cy="7" r="4.9" stroke="none"/><path stroke="none" d="M15.57 3.04c-.22-.53.16-1.07.73-.98a5 5 0 0 1 0 9.88c-.57.09-.95-.45-.73-.98a10.6 10.6 0 0 0 0-7.92ZM17.86 15.6c-.43-.58.04-1.37.75-1.26A5.19 5.19 0 0 1 23 19.46v1.48c0 .53-.43.96-.96.96h-2.78V19c0-1.28-.51-2.48-1.4-3.4Z"/></g></svg>';
}
