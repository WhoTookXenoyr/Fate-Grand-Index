  // the site's page comes in pieces (tools/split.py): NA's data, then the rest. In the downloaded page the whole app is here
  window.RG = RG;
  const get = (f) => new Promise((done, bad) => { const el = document.createElement("script"); el.src = f; el.async = false; el.onload = done; el.onerror = bad; document.head.appendChild(el); });
  return Promise.all((RG.data ? [] : ["@@atlas@@"]).concat("@@core@@").map(get)).catch(() => {
    const n = document.getElementById("notice"); if (n) { n.textContent = "Fate/Grand Index couldn't load. Check your connection, then reload the page."; n.hidden = false; }
  });
