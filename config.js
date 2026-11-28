// ============================================================
//  NASTAVENÍ HRY – tady upravujete vše potřebné
// ============================================================
window.HRA_CONFIG = {
  // Kdy se hra otevře (do té doby běží odpočet). Formát: RRRR-MM-DDTHH:MM:SS+01:00
  START: "2026-12-24T19:00:00+01:00",

  // Název rozehrané hry. Pro zkoušení použijte např. "test1", na Vánoce "vanoce".
  // Změnou názvu začnete úplně novou hru od nuly.
  GAME_ID: "vanoce",

  // Pro vaše testování: adresa ...?test=skritek přeskočí odpočet.
  TEST_KEY: "skritek",

  // Smazání postupu hry: adresa ...?reset=zimoslav-reset
  RESET_KEY: "zimoslav-reset",

  // Text na úvodní obrazovce s odpočtem
  PRANI: "Veselé Vánoce! 🎄",

  // Připojení k Firebase (návod v NAVOD.md). Dokud je zde null, hra běží
  // v testovacím režimu – synchronizuje se jen mezi okny jednoho prohlížeče.
  firebase: null
  /* Po založení Firebase sem vložte něco takového:
  firebase: {
    apiKey: "AIza....",
    authDomain: "unikovka-xxxx.firebaseapp.com",
    databaseURL: "https://unikovka-xxxx-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "unikovka-xxxx",
    appId: "1:....:web:...."
  }
  */
};
