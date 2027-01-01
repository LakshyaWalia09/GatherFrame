try {
  var raw = localStorage.getItem("gatherframe:theme-paint");
  if (raw) {
    var cached = JSON.parse(raw);
    var root = document.documentElement;
    if (cached.theme) root.dataset.theme = cached.theme;
    if (cached.mood) root.dataset.mood = cached.mood;
    if (cached.shape) root.dataset.shape = cached.shape;
    if (cached.surface) root.dataset.surface = cached.surface;
    if (cached.vars) {
      for (var k in cached.vars) {
        if (k.indexOf("--") === 0) root.style.setProperty(k, cached.vars[k]);
      }
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta && cached.vars["--paper"]) meta.setAttribute("content", cached.vars["--paper"]);
    }
  }
} catch (e) {}
