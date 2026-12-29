import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../../models/nutrition/ingredient.dart';

/// The search fetch for one query.
typedef ManualSearchResults = AsyncValue<List<IngredientSearchResult>>;

class ManualSearchSession extends ChangeNotifier {
  ManualSearchSession() {
    field.addListener(_typed);
  }

  final TextEditingController field = TextEditingController();
  Timer? _debounce;
  String _query = '';
  String _text = '';

  String get query => _query;

  void _typed() {
    final text = field.text.trim();
    if (_text == text) return;
    _text = text;
    _debounce?.cancel();
    if (text != _query) {
      _debounce = Timer(const Duration(milliseconds: 300), () {
        _query = text;
        notifyListeners();
      });
    }
    notifyListeners();
  }

  ({String query, ManualSearchResults results}) shown(
    ManualSearchResults results,
  ) => (
    query: _text,
    results: _text == _query ? results : const AsyncLoading(),
  );

  @override
  void dispose() {
    _debounce?.cancel();
    field.dispose();
    super.dispose();
  }
}
