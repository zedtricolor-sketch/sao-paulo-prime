(function () {
  var el = document.getElementById('diag');
  if (el) el.textContent = 'EXT JS rodou. supabase=' + (typeof window.supabase);
})();
