// ===== You Crossed My Mind ❤️ =====
// Everything is stored in Supabase, so it is the same on every device.

const PAGE_SIZE = 20;               // history entries shown at a time
const $ = (id) => document.getElementById(id);

let db = null;                      // the Supabase connection
let isOwner = false;                // true only when YOU are signed in
let visibleCount = PAGE_SIZE;
let latestRequest = 0;              // stops an old, slow reply overwriting a new one

start();

function start() {
  startHearts();

  if (CONFIG.SUPABASE_URL.startsWith("PASTE_") || CONFIG.SUPABASE_KEY.startsWith("PASTE_")) {
    showStatus("Almost there! Add your Supabase details in js/config.js 💌");
    return;
  }
  if (!window.supabase) {
    showStatus("Could not load. Check your internet and refresh the page.");
    return;
  }

  db = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
  setUpEvents();

  // Runs on page load, on sign in and on sign out.
  // setTimeout is needed: Supabase must finish its own work first.
  db.auth.onAuthStateChange((event, session) => {
    if (event === "TOKEN_REFRESHED") return;
    setTimeout(() => updateOwner(session), 0);
  });

  // Live updates: reload when anything changes on any device
  db.channel("entries-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "entries" }, refresh)
    .subscribe();

  // Backup plan, in case the live connection drops (e.g. phone was asleep)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
}

function setUpEvents() {
  document.querySelectorAll("[data-kind]").forEach((button) => {
    button.addEventListener("click", () => addEntry(button.dataset.kind, button));
  });

  $("moreBtn").addEventListener("click", () => {
    visibleCount += PAGE_SIZE;
    refresh();
  });

  $("authBtn").addEventListener("click", async () => {
    if ($("authBtn").dataset.signedIn) {
      await db.auth.signOut({ scope: "local" });   // only this device
    } else {
      $("loginError").textContent = "";
      $("loginDialog").showModal();
    }
  });

  $("cancelLogin").addEventListener("click", () => $("loginDialog").close());

  $("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const { error } = await db.auth.signInWithPassword({
      email: $("email").value.trim(),
      password: $("password").value,
    });
    if (error) {
      $("loginError").textContent = error.message;
      return;
    }
    $("password").value = "";
    $("loginDialog").close();
  });
}

// Ask the database whether the signed-in person is the owner
async function updateOwner(session) {
  isOwner = false;
  if (session) {
    const { data, error } = await db.rpc("am_i_owner");
    isOwner = !error && data === true;
    if (!isOwner) showStatus("This account is not the owner, so it can only look. 🌸");
  }
  $("controls").hidden = !isOwner;
  $("authBtn").textContent = session ? "Sign out" : "Owner sign in";
  $("authBtn").dataset.signedIn = session ? "yes" : "";
  refresh();
}

// Read the totals and the history from the database
async function refresh() {
  const requestNumber = ++latestRequest;

  const countOf = (kind) =>
    db.from("entries").select("id", { count: "exact", head: true }).eq("kind", kind);

  const [remembered, missed, history] = await Promise.all([
    countOf("remember"),
    countOf("miss"),
    db.from("entries")
      .select("id, kind, created_at, entry_notes(note, is_private)")
      .order("created_at", { ascending: false })
      .range(0, visibleCount - 1),
  ]);

  if (requestNumber !== latestRequest) return;

  const error = remembered.error || missed.error || history.error;
  if (error) {
    console.error(error);
    showStatus("Couldn't reach the memory box. Please try again in a moment.");
    return;
  }

  const total = remembered.count + missed.count;
  setNumber("total", total);
  setNumber("rememberCount", remembered.count);
  setNumber("missCount", missed.count);
  drawHistory(history.data);
  $("empty").hidden = total > 0;
  $("moreBtn").hidden = history.data.length >= total;
}

// Save one click
async function addEntry(kind, button) {
  const buttons = document.querySelectorAll("[data-kind]");
  buttons.forEach((b) => (b.disabled = true));      // prevents double clicks
  showStatus("Saving...");
  wakeSound();                                      // must happen during the tap

  const { error } = await db.rpc("add_entry", {
    p_kind: kind,
    p_note: $("note").value,
    p_private: $("isPrivate").checked,
  });

  buttons.forEach((b) => (b.disabled = false));

  if (error) {
    console.error(error);
    showStatus("That didn't save. Your note is still here, so please try again.");
    return;
  }

  $("note").value = "";
  $("isPrivate").checked = false;
  showStatus(kind === "remember" ? "Saved. You were on my mind ❤️" : "Saved. Missing you 🥺");
  heartBurst(button);
  playChime(kind);
  refresh();
}

async function deleteEntry(id) {
  if (!confirm("Remove this moment? The count will go down by 1.")) return;
  const { error } = await db.from("entries").delete().eq("id", id);
  if (error) showStatus("Couldn't remove it. Please try again.");
  refresh();
}

function drawHistory(entries) {
  const list = $("historyList");
  list.replaceChildren();

  for (const entry of entries) {
    const item = document.createElement("li");
    item.className = "card entry";

    const top = document.createElement("div");
    top.className = "entry-top";
    const kind = makeElement("span", "entry-kind",
      entry.kind === "remember" ? "❤️ Remembered you" : "🥺 Missed you");
    const time = makeElement("time", "", formatDate(entry.created_at));
    time.dateTime = entry.created_at;
    top.append(kind, time);
    item.append(top);

    // textContent (inside makeElement) means a note can never run as code
    const note = entry.entry_notes;
    if (note) {
      item.append(makeElement("p", "entry-note", (note.is_private ? "🔒 " : "") + note.note));
    }

    if (isOwner) {
      const remove = makeElement("button", "link", "Remove");
      remove.type = "button";
      remove.addEventListener("click", () => deleteEntry(entry.id));
      item.append(remove);
    }
    list.append(item);
  }
}

// ---------- Small helpers ----------

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// Shown in the time zone of whoever is looking
function formatDate(value) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function setNumber(id, value) {
  const element = $(id);
  const text = String(value);
  if (element.textContent === text) return;
  element.textContent = text;
  element.classList.remove("bump");
  void element.offsetWidth;          // restarts the animation
  element.classList.add("bump");
}

function showStatus(message) {
  $("status").textContent = message;
}

// ---------- Sound effects (made by the browser, no audio files) ----------

let audio = null;

function wakeSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audio) audio = new AudioContext();
  if (audio.state !== "running") audio.resume().catch(() => {});
}

function playChime(kind) {
  if (!audio) return;
  // Musical notes in Hz: bright and rising for "remember", soft and falling for "miss"
  const notes = kind === "remember" ? [523, 659, 784, 1047] : [659, 523, 440];

  notes.forEach((frequency, i) => {
    const startAt = audio.currentTime + i * 0.13;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "sine";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(0.18, startAt + 0.02);   // loudness
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.7);  // fade out
    tone.connect(volume).connect(audio.destination);
    tone.start(startAt);
    tone.stop(startAt + 0.75);
  });
}

// ---------- Floating hearts ----------

function addHeart({ left, bottom, size, seconds, className = "" }) {
  const heart = makeElement("span", className, "♥");
  heart.style.left = left;
  if (bottom) heart.style.bottom = bottom;
  heart.style.fontSize = size + "px";
  heart.style.animationDuration = seconds + "s";
  heart.style.setProperty("--drift", (Math.random() * 120 - 60) + "px");
  heart.addEventListener("animationend", () => heart.remove());
  $("hearts").append(heart);
}

function startHearts() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  setInterval(() => {
    if (document.hidden) return;
    addHeart({ left: Math.random() * 100 + "%", size: 12 + Math.random() * 20, seconds: 9 + Math.random() * 7 });
  }, 900);
}

function heartBurst(button) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = button.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    addHeart({
      left: box.left + Math.random() * box.width + "px",
      bottom: window.innerHeight - box.top + "px",
      size: 16 + Math.random() * 18,
      seconds: 2 + Math.random() * 2,
      className: "burst",
    });
  }
}
