class KeyedActionLock<K extends Object> {
  KeyedActionLock({required void Function() onChange}) : _onChange = onChange;

  final void Function() _onChange;
  K? _pending;

  K? get pending => _pending;

  bool get locked => _pending != null;

  bool isPending(K key) => _pending == key;

  Future<bool> run(K key, Future<void> Function() action) async {
    if (_pending != null) return false;
    _pending = key;
    _onChange();
    try {
      await action();
    } finally {
      _pending = null;
      _onChange();
    }
    return true;
  }
}
