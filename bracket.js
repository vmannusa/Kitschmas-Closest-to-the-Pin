/**
 * KITSCHMAS 2026 BRACKET — Live 24-Movie Holiday Tournament Module
 * Stores all data under /bracket/$code in the existing Firebase Realtime Database
 * (with automatic ?net=local / BroadcastChannel sync for local multi-tab testing).
 */
(function () {
  'use strict';

  const ALLOWED_HOST_EMAILS = ['vmann.usa@gmail.com'];

  const ROUND_ORDER = ['r1', 'r2', 'r3', 'r4', 'r5'];
  const DIV_ORDER = ['d1', 'd2', 'd3', 'd4'];

  const DEFAULT_ROUNDS = {
    r1: { name: 'Round 1 · Play-In', time: '7:00 to 7:45 PM' },
    r2: { name: 'Round 2 · Sweet 16', time: '7:50 to 8:30 PM' },
    r3: { name: 'Round 3 · Elite 8 Division Finals', time: '8:40 to 9:10 PM' },
    r4: { name: 'Round 4 · Final Four, live vote', time: '9:30 PM' },
    r5: { name: 'Round 5 · Championship, secret ballot', time: '10:00 PM' }
  };

  const DEFAULT_DIVISIONS = {
    d1: {
      name: 'Comedy Chaos',
      seeds: [
        'Elf',
        "National Lampoon's Christmas Vacation",
        'The Santa Clause',
        'Four Christmases',
        'Jingle All the Way',
        'Scrooged'
      ]
    },
    d2: {
      name: '90s & Nostalgia',
      seeds: [
        'Home Alone',
        'How the Grinch Stole Christmas (2000)',
        'A Christmas Story',
        'The Muppet Christmas Carol',
        'The Polar Express',
        'A Charlie Brown Christmas'
      ]
    },
    d3: {
      name: 'Classics & Rom-Coms',
      seeds: [
        'Love Actually',
        'The Holiday',
        'White Christmas',
        "It's a Wonderful Life",
        'The Family Stone',
        'Miracle on 34th Street'
      ]
    },
    d4: {
      name: 'Wildcards & Debates',
      seeds: [
        'Die Hard',
        'The Nightmare Before Christmas',
        'Bad Santa',
        'Gremlins',
        'Edward Scissorhands',
        'Office Christmas Party'
      ]
    }
  };

  // Fixed 23-matchup bracket graph
  const MATCHUPS = [
    // Round 1: Play-In (seed 4 vs 5, seed 3 vs 6 in each division)
    { id: 'pi1', round: 'r1', div: 'd1', a: { seed: 4, div: 'd1' }, b: { seed: 5, div: 'd1' } },
    { id: 'pi2', round: 'r1', div: 'd1', a: { seed: 3, div: 'd1' }, b: { seed: 6, div: 'd1' } },
    { id: 'pi3', round: 'r1', div: 'd2', a: { seed: 4, div: 'd2' }, b: { seed: 5, div: 'd2' } },
    { id: 'pi4', round: 'r1', div: 'd2', a: { seed: 3, div: 'd2' }, b: { seed: 6, div: 'd2' } },
    { id: 'pi5', round: 'r1', div: 'd3', a: { seed: 4, div: 'd3' }, b: { seed: 5, div: 'd3' } },
    { id: 'pi6', round: 'r1', div: 'd3', a: { seed: 3, div: 'd3' }, b: { seed: 6, div: 'd3' } },
    { id: 'pi7', round: 'r1', div: 'd4', a: { seed: 4, div: 'd4' }, b: { seed: 5, div: 'd4' } },
    { id: 'pi8', round: 'r1', div: 'd4', a: { seed: 3, div: 'd4' }, b: { seed: 6, div: 'd4' } },

    // Round 2: Sweet 16 (seed 1 vs 4/5 winner, seed 2 vs 3/6 winner)
    { id: 's1', round: 'r2', div: 'd1', a: { seed: 1, div: 'd1' }, b: { from: 'pi1' } },
    { id: 's2', round: 'r2', div: 'd1', a: { seed: 2, div: 'd1' }, b: { from: 'pi2' } },
    { id: 's3', round: 'r2', div: 'd2', a: { seed: 1, div: 'd2' }, b: { from: 'pi3' } },
    { id: 's4', round: 'r2', div: 'd2', a: { seed: 2, div: 'd2' }, b: { from: 'pi4' } },
    { id: 's5', round: 'r2', div: 'd3', a: { seed: 1, div: 'd3' }, b: { from: 'pi5' } },
    { id: 's6', round: 'r2', div: 'd3', a: { seed: 2, div: 'd3' }, b: { from: 'pi6' } },
    { id: 's7', round: 'r2', div: 'd4', a: { seed: 1, div: 'd4' }, b: { from: 'pi7' } },
    { id: 's8', round: 'r2', div: 'd4', a: { seed: 2, div: 'd4' }, b: { from: 'pi8' } },

    // Round 3: Elite 8 Division Finals
    { id: 'f1', round: 'r3', div: 'd1', a: { from: 's1' }, b: { from: 's2' } },
    { id: 'f2', round: 'r3', div: 'd2', a: { from: 's3' }, b: { from: 's4' } },
    { id: 'f3', round: 'r3', div: 'd3', a: { from: 's5' }, b: { from: 's6' } },
    { id: 'f4', round: 'r3', div: 'd4', a: { from: 's7' }, b: { from: 's8' } },

    // Round 4: Final Four (f1 vs f3, f2 vs f4)
    { id: 'sf1', round: 'r4', div: null, a: { from: 'f1' }, b: { from: 'f3' } },
    { id: 'sf2', round: 'r4', div: null, a: { from: 'f2' }, b: { from: 'f4' } },

    // Round 5: Championship
    { id: 'champ', round: 'r5', div: null, a: { from: 'sf1' }, b: { from: 'sf2' } }
  ];

  const MATCHUP_BY_ID = {};
  const ROUND_MATCHUPS = { r1: [], r2: [], r3: [], r4: [], r5: [] };
  const DIRECT_CHILDREN = {};

  for (const m of MATCHUPS) {
    MATCHUP_BY_ID[m.id] = m;
    ROUND_MATCHUPS[m.round].push(m.id);
    if (m.a.from) {
      if (!DIRECT_CHILDREN[m.a.from]) DIRECT_CHILDREN[m.a.from] = [];
      DIRECT_CHILDREN[m.a.from].push(m.id);
    }
    if (m.b.from) {
      if (!DIRECT_CHILDREN[m.b.from]) DIRECT_CHILDREN[m.b.from] = [];
      DIRECT_CHILDREN[m.b.from].push(m.id);
    }
  }

  function getDownstreamIds(matchId) {
    const visited = new Set();
    const queue = [...(DIRECT_CHILDREN[matchId] || [])];
    while (queue.length > 0) {
      const id = queue.shift();
      if (visited.has(id)) continue;
      visited.add(id);
      for (const next of DIRECT_CHILDREN[id] || []) {
        queue.push(next);
      }
    }
    return Array.from(visited);
  }

  function cloneDefaults() {
    return {
      title: 'KITSCHMAS 2026 Bracket',
      subtitle: '24-Movie Holiday Championship',
      rounds: JSON.parse(JSON.stringify(DEFAULT_ROUNDS)),
      divisions: JSON.parse(JSON.stringify(DEFAULT_DIVISIONS))
    };
  }

  function getBridge() {
    return window.KitschmasBridge;
  }

  function escapeHtml(str) {
    const b = getBridge();
    if (b && b.escapeHtml) return b.escapeHtml(str);
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeCode(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  }

  function getSeedsArray(divObj) {
    if (!divObj || !divObj.seeds) return [];
    if (Array.isArray(divObj.seeds)) return divObj.seeds;
    const arr = [];
    for (let i = 0; i < 6; i++) {
      arr.push(divObj.seeds[String(i)] || '');
    }
    return arr;
  }

  function resolveSource(src, data) {
    if (!src) return null;
    if (typeof src.seed === 'number') {
      const div = data && data.meta && data.meta.divisions && data.meta.divisions[src.div];
      const seeds = getSeedsArray(div);
      const name = seeds[src.seed - 1];
      if (!name) return null;
      return { seed: src.seed, name, div: src.div };
    }
    if (src.from) {
      const winSide = data && data.winners && data.winners[src.from];
      if (winSide !== 'a' && winSide !== 'b') return null;
      const prev = MATCHUP_BY_ID[src.from];
      if (!prev) return null;
      return resolveSource(winSide === 'a' ? prev.a : prev.b, data);
    }
    return null;
  }

  function resolveMatchup(matchId, data) {
    const m = MATCHUP_BY_ID[matchId];
    const teamA = resolveSource(m.a, data);
    const teamB = resolveSource(m.b, data);
    const isOpen = !!(data && data.open && data.open[matchId] === true);
    const winner = (data && data.winners && (data.winners[matchId] === 'a' || data.winners[matchId] === 'b'))
      ? data.winners[matchId]
      : null;
    const isFlipped = !!(data && data.flipped && data.flipped[matchId] === true);
    const voteMap = (data && data.votes && data.votes[matchId]) || {};
    let votesA = 0;
    let votesB = 0;
    for (const val of Object.values(voteMap)) {
      if (val === 'a') votesA++;
      else if (val === 'b') votesB++;
    }
    const myVote = brState.uid && (voteMap[brState.uid] === 'a' || voteMap[brState.uid] === 'b')
      ? voteMap[brState.uid]
      : null;
    return {
      id: matchId,
      round: m.round,
      div: m.div,
      teamA,
      teamB,
      ready: !!(teamA && teamB),
      isOpen,
      winner,
      isFlipped,
      votesA,
      votesB,
      totalVotes: votesA + votesB,
      myVote
    };
  }

  function getRoundMeta(data, roundId) {
    const r = data && data.meta && data.meta.rounds && data.meta.rounds[roundId];
    const def = DEFAULT_ROUNDS[roundId];
    return {
      name: (r && r.name) || def.name,
      time: (r && typeof r.time === 'string') ? r.time : def.time
    };
  }

  function getDivName(data, divId) {
    const d = data && data.meta && data.meta.divisions && data.meta.divisions[divId];
    return (d && d.name) || DEFAULT_DIVISIONS[divId].name;
  }

  function computeStatusSummary(data) {
    const champM = resolveMatchup('champ', data);
    if (champM.winner) {
      const champTeam = champM.winner === 'a' ? champM.teamA : champM.teamB;
      return {
        kind: 'champion',
        primary: `Champion: ${champTeam ? champTeam.name : 'TBD'}`,
        secondary: 'Tournament complete',
        openIds: []
      };
    }

    const openIds = MATCHUPS.map((m) => m.id).filter((id) => data && data.open && data.open[id] === true);
    if (openIds.length === 0) {
      return {
        kind: 'closed',
        primary: 'Voting is closed right now',
        secondary: 'Watch for the Host to open the next round.',
        openIds: []
      };
    }

    const firstM = resolveMatchup(openIds[0], data);
    const roundMeta = getRoundMeta(data, firstM.round);
    if (openIds.length === 1) {
      const vsText = (firstM.teamA && firstM.teamB)
        ? `${firstM.teamA.name} vs ${firstM.teamB.name}`
        : firstM.id.toUpperCase();
      return {
        kind: 'open',
        kicker: `VOTE NOW · ${roundMeta.name}`,
        primary: vsText,
        secondary: firstM.round === 'r5' ? 'Secret ballot — tap your pick to vote' : 'Tap a movie below to cast or change your vote',
        openIds
      };
    }

    return {
      kind: 'open',
      kicker: `VOTE NOW · ${roundMeta.name}`,
      primary: `${openIds.length} matchups open`,
      secondary: 'Tap a movie in any open matchup to cast or change your vote',
      openIds
    };
  }

  /* ========================================================================
     BRACKET TRANSPORT (Firebase /bracket/$code OR local multi-tab sync)
  ======================================================================== */
  const BracketTransport = (() => {
    let currentCode = null;
    let listenerCb = null;
    let bc = null;
    let storageHandler = null;
    let fbRef = null;
    let fbHandler = null;

    function useFirebase() {
      const b = getBridge();
      return !!(b && b.NET_MODE === 'firebase');
    }

    function localKey(code) {
      return 'kitschmas_bracket_v1_' + code;
    }

    function readLocal(code) {
      try {
        const raw = localStorage.getItem(localKey(code));
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }

    function writeLocal(code, obj) {
      localStorage.setItem(localKey(code), JSON.stringify(obj));
      if (bc) {
        try { bc.postMessage({ type: 'bracket_update', code, data: obj }); } catch {}
      }
    }

    function setNested(obj, path, value) {
      const parts = path.split('/').filter(Boolean);
      let cur = obj;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      const last = parts[parts.length - 1];
      if (value === null || value === undefined) delete cur[last];
      else cur[last] = value;
    }

    return {
      async getUid() {
        const b = getBridge();
        if (useFirebase()) {
          const fb = await b.ensureFirebase();
          return fb.uid;
        }
        return b.randomLocalUid();
      },

      async exists(code) {
        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          const snap = await fb.db.ref('bracket/' + code + '/meta').once('value');
          return snap.exists();
        }
        return !!readLocal(code);
      },

      async fetch(code) {
        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          const snap = await fb.db.ref('bracket/' + code).once('value');
          return snap.exists() ? snap.val() : null;
        }
        return readLocal(code);
      },

      async create(code, initialData) {
        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          await fb.db.ref('bracket/' + code).set(initialData);
          return;
        }
        writeLocal(code, initialData);
      },

      async subscribe(code, onData) {
        this.unsubscribe();
        currentCode = code;
        listenerCb = onData;

        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          fbRef = fb.db.ref('bracket/' + code);
          fbHandler = (snap) => onData(snap.val());
          fbRef.on('value', fbHandler);
          return;
        }

        if (typeof BroadcastChannel !== 'undefined') {
          bc = new BroadcastChannel('kitschmas_bracket_' + code);
          bc.onmessage = (ev) => {
            if (ev.data && ev.data.code === code) onData(ev.data.data);
          };
        }

        storageHandler = (ev) => {
          if (ev.key === localKey(code)) onData(readLocal(code));
        };
        window.addEventListener('storage', storageHandler);
        onData(readLocal(code));
      },

      unsubscribe() {
        if (fbRef && fbHandler) {
          fbRef.off('value', fbHandler);
          fbRef = null;
          fbHandler = null;
        }
        if (bc) {
          try { bc.close(); } catch {}
          bc = null;
        }
        if (storageHandler) {
          window.removeEventListener('storage', storageHandler);
          storageHandler = null;
        }
        currentCode = null;
        listenerCb = null;
      },

      async writePath(relPath, value) {
        if (!currentCode) return;
        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          const ref = fb.db.ref('bracket/' + currentCode + '/' + relPath);
          if (value === null || value === undefined) await ref.remove();
          else await ref.set(value);
          return;
        }
        const cur = readLocal(currentCode) || {};
        setNested(cur, relPath, value);
        writeLocal(currentCode, cur);
        if (listenerCb) listenerCb(cur);
      },

      async multiUpdate(updatesObj) {
        if (!currentCode) return;
        if (useFirebase()) {
          const fb = await getBridge().ensureFirebase();
          await fb.db.ref('bracket/' + currentCode).update(updatesObj);
          return;
        }
        const cur = readLocal(currentCode) || {};
        for (const [relPath, val] of Object.entries(updatesObj)) {
          setNested(cur, relPath, val);
        }
        writeLocal(currentCode, cur);
        if (listenerCb) listenerCb(cur);
      }
    };
  })();

  /* ========================================================================
     BRACKET MODULE STATE
  ======================================================================== */
  const urlParams = new URLSearchParams(window.location.search);

  const brState = {
    uid: null,
    code: null,
    data: null,
    subView: 'guest', // 'guest' | 'host'
    hostSection: 'rounds', // 'rounds' | 'setup'
    mobileRoundFilter: 'all', // 'all' | 'r1'..'r5'
    entryMode: urlParams.get('bracket') ? 'join' : 'host',
    prefillCode: normalizeCode(urlParams.get('bracket') || ''),
    formError: '',
    setupErrors: [],
    setupDraft: null,
    lastCoinFlips: [],
    confirmResetOpen: false,
    busy: false
  };

  function saveBracketSession(code, subView) {
    try {
      sessionStorage.setItem('kitschmas_bracket_session_v1', JSON.stringify({ code, subView, savedAt: Date.now() }));
    } catch {}
  }

  function clearBracketSession() {
    try {
      sessionStorage.removeItem('kitschmas_bracket_session_v1');
    } catch {}
  }

  function readBracketSession() {
    try {
      const raw = sessionStorage.getItem('kitschmas_bracket_session_v1');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function isHostOf(data) {
    if (!data || !data.meta) return false;
    const b = getBridge();
    const authUser = b && b.getAuthUser ? b.getAuthUser() : null;
    if (brState.uid && data.meta.hostUid === brState.uid) return true;
    if (authUser && authUser.uid && data.meta.hostUid === authUser.uid) return true;
    if (authUser && authUser.email) {
      const em = authUser.email.toLowerCase();
      if (ALLOWED_HOST_EMAILS.includes(em)) return true;
      if (data.meta.hostEmail && data.meta.hostEmail.toLowerCase() === em) return true;
    }
    return false;
  }

  function buildBracketShareUrl(code) {
    const b = getBridge();
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('bracket', code);
    if (b && b.NET_MODE === 'local_tabs') {
      url.searchParams.set('net', 'local');
    }
    return url.toString();
  }

  function refreshUI() {
    const b = getBridge();
    if (b && b.renderApp) b.renderApp();
  }

  function onBracketSnapshot(data) {
    if (!data || !data.meta) {
      getBridge().showToast('Bracket event not found.', true);
      leaveBracket();
      return;
    }
    brState.data = data;
    if (!isHostOf(data) && brState.subView === 'host') {
      brState.subView = 'guest';
    }
    refreshUI();
  }

  /* ========================================================================
     BRACKET ACTIONS (CREATE, OPEN, VOTE, HOST ROUND CONTROLS, SETUP, RESET)
  ======================================================================== */
  async function createBracketEvent() {
    const b = getBridge();
    brState.formError = '';
    brState.busy = true;
    refreshUI();
    try {
      const uid = await BracketTransport.getUid();
      brState.uid = uid;
      let code = b.randomRoomCode();
      for (let i = 0; i < 8; i++) {
        if (!(await BracketTransport.exists(code))) break;
        code = b.randomRoomCode();
      }
      const authUser = b.getAuthUser ? b.getAuthUser() : null;
      const defs = cloneDefaults();
      const initial = {
        meta: {
          code,
          hostUid: uid,
          hostEmail: (authUser && authUser.email) || '',
          title: defs.title,
          subtitle: defs.subtitle,
          createdAt: Date.now(),
          rounds: defs.rounds,
          divisions: defs.divisions
        },
        open: {},
        winners: {},
        flipped: {},
        votes: {}
      };
      await BracketTransport.create(code, initial);
      brState.code = code;
      brState.subView = 'host';
      brState.hostSection = 'rounds';
      brState.lastCoinFlips = [];
      brState.setupDraft = null;
      saveBracketSession(code, 'host');
      await BracketTransport.subscribe(code, onBracketSnapshot);
      b.SoundFX.lockIn();
      b.showToast(`Bracket ${code} created!`);
    } catch (err) {
      const msg = (err && err.message) || 'Could not create bracket event.';
      brState.formError = /permission_denied/i.test(msg)
        ? 'Firebase blocked access to /bracket. Paste the updated database.rules.json into Firebase Console → Realtime Database → Rules and click Publish, then try again.'
        : msg;
    } finally {
      brState.busy = false;
      refreshUI();
    }
  }

  async function openBracketByCode(rawCode, preferHostView) {
    const b = getBridge();
    const code = normalizeCode(rawCode);
    if (code.length !== 4) {
      brState.formError = 'Enter a 4-letter bracket code.';
      refreshUI();
      return false;
    }
    brState.formError = '';
    brState.busy = true;
    refreshUI();
    try {
      const uid = await BracketTransport.getUid();
      brState.uid = uid;
      const existing = await BracketTransport.fetch(code);
      if (!existing || !existing.meta) {
        brState.formError = `Bracket "${code}" was not found. Check the code with your host.`;
        return false;
      }
      brState.code = code;
      brState.data = existing;
      brState.subView = (preferHostView && isHostOf(existing)) ? 'host' : 'guest';
      brState.setupDraft = null;
      brState.lastCoinFlips = [];
      saveBracketSession(code, brState.subView);
      await BracketTransport.subscribe(code, onBracketSnapshot);
      b.SoundFX.lockIn();
      return true;
    } catch (err) {
      const msg = (err && err.message) || 'Could not open bracket.';
      brState.formError = /permission_denied/i.test(msg)
        ? 'Firebase blocked access to /bracket. Paste the updated database.rules.json into Firebase Console → Realtime Database → Rules and click Publish, then try again.'
        : msg;
      return false;
    } finally {
      brState.busy = false;
      refreshUI();
    }
  }

  function leaveBracket() {
    BracketTransport.unsubscribe();
    clearBracketSession();
    brState.code = null;
    brState.data = null;
    brState.subView = 'guest';
    brState.setupDraft = null;
    brState.setupErrors = [];
    brState.lastCoinFlips = [];
    brState.confirmResetOpen = false;
    brState.formError = '';
    // Clear ?bracket= from URL cleanly without reloading
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('bracket')) {
        url.searchParams.delete('bracket');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {}
    refreshUI();
  }

  async function castGuestVote(matchId, side) {
    const b = getBridge();
    if (!brState.data || !brState.code) return;
    if (side !== 'a' && side !== 'b') return;
    const m = resolveMatchup(matchId, brState.data);
    if (!m.isOpen || !m.ready) {
      b.showToast('Voting is not open for this matchup.', true);
      return;
    }
    try {
      brState.uid = await BracketTransport.getUid();
      await BracketTransport.writePath(`votes/${matchId}/${brState.uid}`, side);
      const pickedTeam = side === 'a' ? m.teamA : m.teamB;
      b.SoundFX.lockIn();
      b.showToast(`Voted for ${pickedTeam.name}`);
    } catch (err) {
      b.showToast((err && err.message) || 'Could not record vote.', true);
    }
  }

  async function hostOpenRound(roundId) {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data)) return;
    const ids = ROUND_MATCHUPS[roundId] || [];

    // Block opening if any matchup in this round is missing teams from earlier rounds
    const missing = ids.filter((id) => !resolveMatchup(id, brState.data).ready);
    if (missing.length > 0) {
      const roundIdx = ROUND_ORDER.indexOf(roundId);
      const prevRoundName = roundIdx > 0 ? getRoundMeta(brState.data, ROUND_ORDER[roundIdx - 1]).name : 'earlier round';
      b.showToast(`Cannot open ${getRoundMeta(brState.data, roundId).name} yet — finish ${prevRoundName} first (${missing.length} matchup${missing.length === 1 ? '' : 's'} missing teams).`, true);
      return;
    }

    const undecided = ids.filter((id) => !resolveMatchup(id, brState.data).winner);
    if (undecided.length === 0) {
      b.showToast(`${getRoundMeta(brState.data, roundId).name} already has all winners decided.`, true);
      return;
    }

    const updates = {};
    for (const id of undecided) {
      updates[`open/${id}`] = true;
    }
    brState.lastCoinFlips = [];
    await BracketTransport.multiUpdate(updates);
    b.SoundFX.lockIn();
    b.showToast(`Opened ${undecided.length} matchup${undecided.length === 1 ? '' : 's'} in ${getRoundMeta(brState.data, roundId).name}.`);
  }

  async function hostCloseRoundAndSetWinners(roundId) {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data)) return;
    const ids = ROUND_MATCHUPS[roundId] || [];
    const openInRound = ids.filter((id) => brState.data.open && brState.data.open[id] === true);
    if (openInRound.length === 0) {
      b.showToast(`No matchups are currently open in ${getRoundMeta(brState.data, roundId).name}.`, true);
      return;
    }

    const updates = {};
    const flips = [];

    for (const id of openInRound) {
      const m = resolveMatchup(id, brState.data);
      updates[`open/${id}`] = null;
      if (!m.ready) continue;

      let chosenSide;
      let wasFlipped = false;
      if (m.votesA > m.votesB) {
        chosenSide = 'a';
      } else if (m.votesB > m.votesA) {
        chosenSide = 'b';
      } else {
        // Tie -> 50/50 random coin flip
        chosenSide = Math.random() < 0.5 ? 'a' : 'b';
        wasFlipped = true;
        const winTeam = chosenSide === 'a' ? m.teamA : m.teamB;
        flips.push({
          id,
          winnerName: winTeam.name,
          score: `${m.votesA}–${m.votesB}`
        });
      }

      updates[`winners/${id}`] = chosenSide;
      updates[`flipped/${id}`] = wasFlipped ? true : null;

      // If this overwrote an existing winner, clear downstream
      const prevWinner = brState.data.winners && brState.data.winners[id];
      if (prevWinner && prevWinner !== chosenSide) {
        for (const depId of getDownstreamIds(id)) {
          updates[`winners/${depId}`] = null;
          updates[`flipped/${depId}`] = null;
          updates[`open/${depId}`] = null;
          updates[`votes/${depId}`] = null;
        }
      }
    }

    brState.lastCoinFlips = flips;
    await BracketTransport.multiUpdate(updates);
    b.SoundFX.reveal();
    if (flips.length > 0) {
      const listStr = flips.map((f) => `${f.id.toUpperCase()} → ${f.winnerName} (${f.score})`).join(', ');
      b.showToast(`Round closed! Coin flip decided: ${listStr}`);
    } else {
      b.showToast(`${getRoundMeta(brState.data, roundId).name} closed and winners set!`);
    }
  }

  async function hostSetManualWinner(matchId, side) {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data)) return;
    if (side !== 'a' && side !== 'b') return;
    const m = resolveMatchup(matchId, brState.data);
    if (!m.ready) {
      b.showToast('Both teams must be determined before setting a winner.', true);
      return;
    }

    const prevWinner = brState.data.winners && brState.data.winners[matchId];
    const updates = {};
    updates[`open/${matchId}`] = null;
    updates[`winners/${matchId}`] = side;
    updates[`flipped/${matchId}`] = null;

    let clearedCount = 0;
    if (prevWinner && prevWinner !== side) {
      for (const depId of getDownstreamIds(matchId)) {
        const hadData = (brState.data.winners && brState.data.winners[depId]) ||
          (brState.data.open && brState.data.open[depId]) ||
          (brState.data.votes && brState.data.votes[depId]);
        if (hadData) clearedCount++;
        updates[`winners/${depId}`] = null;
        updates[`flipped/${depId}`] = null;
        updates[`open/${depId}`] = null;
        updates[`votes/${depId}`] = null;
      }
    }

    await BracketTransport.multiUpdate(updates);
    const chosen = side === 'a' ? m.teamA : m.teamB;
    b.SoundFX.lockIn();
    if (clearedCount > 0) {
      b.showToast(`Winner set: ${chosen.name}. Cleared ${clearedCount} dependent later matchup${clearedCount === 1 ? '' : 's'}.`);
    } else {
      b.showToast(`Winner set: ${chosen.name}`);
    }
  }

  async function hostCloseAllVoting() {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data)) return;
    await BracketTransport.writePath('open', null);
    b.showToast('All voting closed.');
  }

  async function hostResetBracketConfirmed() {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data)) return;
    brState.confirmResetOpen = false;
    brState.lastCoinFlips = [];
    await BracketTransport.multiUpdate({
      open: null,
      winners: null,
      flipped: null,
      votes: null
    });
    b.SoundFX.lockIn();
    b.showToast('Bracket reset — all winners and votes cleared.');
  }

  function initSetupDraft() {
    if (!brState.data || !brState.data.meta) return;
    const meta = brState.data.meta;
    const draft = {
      title: meta.title || 'KITSCHMAS 2026 Bracket',
      subtitle: meta.subtitle || '',
      rounds: {},
      divisions: {}
    };
    for (const rId of ROUND_ORDER) {
      const rm = getRoundMeta(brState.data, rId);
      draft.rounds[rId] = { name: rm.name, time: rm.time };
    }
    for (const dId of DIV_ORDER) {
      const div = meta.divisions && meta.divisions[dId];
      draft.divisions[dId] = {
        name: getDivName(brState.data, dId),
        seedsText: getSeedsArray(div).join('\n')
      };
    }
    brState.setupDraft = draft;
    brState.setupErrors = [];
  }

  async function hostSaveSetup() {
    const b = getBridge();
    if (!brState.data || !isHostOf(brState.data) || !brState.setupDraft) return;
    const draft = brState.setupDraft;
    const errors = [];

    const title = (draft.title || '').trim();
    const subtitle = (draft.subtitle || '').trim();
    if (!title) errors.push('Event title cannot be empty.');

    const roundsOut = {};
    for (const rId of ROUND_ORDER) {
      const rName = (draft.rounds[rId].name || '').trim();
      const rTime = (draft.rounds[rId].time || '').trim();
      if (!rName) errors.push(`Round ${rId.slice(1)} name cannot be empty.`);
      roundsOut[rId] = { name: rName.slice(0, 60), time: rTime.slice(0, 40) };
    }

    const divisionsOut = {};
    for (const dId of DIV_ORDER) {
      const dName = (draft.divisions[dId].name || '').trim();
      const lines = (draft.divisions[dId].seedsText || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (!dName) {
        errors.push(`Division ${dId.slice(1)} name cannot be empty.`);
      }
      if (lines.length !== 6) {
        errors.push(`${dName || 'Division ' + dId.slice(1)} must have exactly 6 seeds (currently ${lines.length}).`);
      }
      divisionsOut[dId] = {
        name: dName.slice(0, 60),
        seeds: lines.map((s) => s.slice(0, 80))
      };
    }

    brState.setupErrors = errors;
    if (errors.length > 0) {
      refreshUI();
      return;
    }

    await BracketTransport.multiUpdate({
      'meta/title': title.slice(0, 80),
      'meta/subtitle': subtitle.slice(0, 140),
      'meta/rounds': roundsOut,
      'meta/divisions': divisionsOut
    });
    b.SoundFX.lockIn();
    b.showToast('Bracket setup saved!');
  }

  /* ========================================================================
     RENDERING — ENTRY SCREEN
  ======================================================================== */
  function renderBracketEntry() {
    const b = getBridge();
    const authUser = b.getAuthUser ? b.getAuthUser() : null;
    const authBusy = b.getAuthBusy ? b.getAuthBusy() : false;
    const googleAuthHtml = b.NET_MODE === 'firebase'
      ? (authUser
        ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:16px;margin-top:16px;border-top:1px solid var(--border);font-size:0.86rem;">
            <div style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);">
              Signed in as <strong style="color:var(--ink);">${escapeHtml(authUser.displayName || authUser.email || 'Host')}</strong>
            </div>
            <button type="button" class="link-btn" id="brBtnGoogleOut" style="white-space:nowrap;flex-shrink:0;">Sign out</button>
          </div>`
        : `
          <div style="padding-top:16px;margin-top:16px;border-top:1px solid var(--border);">
            <button type="button" class="btn btn-outline" id="brBtnGoogleIn" style="width:100%;" ${authBusy ? 'disabled' : ''}>
              <span>${authBusy ? 'Signing in…' : 'Sign in with Google (Host Login)'}</span>
            </button>
          </div>`)
      : '';

    const formErrHtml = brState.formError
      ? `<div class="form-feedback" role="alert">${escapeHtml(brState.formError)}</div>`
      : '';

    const modeBody = brState.entryMode === 'host'
      ? `
        <div class="form-stack">
          <p style="margin:0;font-size:0.9rem;color:var(--muted);">
            Launch a live 24-movie holiday bracket with a 4-letter code, QR code, and shareable link. Guests vote from their phones as you open and close each round.
          </p>
          ${formErrHtml}
          <button type="button" class="btn btn-primary btn-lg" id="brBtnCreateEvent" style="width:100%;" ${brState.busy ? 'disabled' : ''}>
            ${brState.busy ? 'Creating Bracket…' : 'Create Bracket Event'}
          </button>
        </div>`
      : `
        <div class="form-stack">
          <div>
            <label class="field-label" for="brJoinCodeInput">4-Letter Bracket Code</label>
            <input id="brJoinCodeInput" class="input input-code" type="text" maxlength="4" placeholder="XXXX" value="${escapeHtml(brState.prefillCode)}" autocomplete="off" spellcheck="false" />
          </div>
          ${formErrHtml}
          <button type="button" class="btn btn-primary btn-lg" id="brBtnOpenEvent" style="width:100%;" ${brState.busy ? 'disabled' : ''}>
            ${brState.busy ? 'Opening Bracket…' : 'Open Bracket'}
          </button>
        </div>`;

    return `
      <section class="hero-grid">
        <div class="surface-clubhouse hero-clubhouse">
          <div>
            <div class="hero-kicker">
              <span>24 Holiday Movies</span>
              <span aria-hidden="true">·</span>
              <span>4 Divisions</span>
              <span aria-hidden="true">·</span>
              <span>5 Live Rounds</span>
            </div>
            <h1 class="hero-title">KITSCHMAS 2026<br/><em>Movie Bracket</em></h1>
            <p class="hero-desc">
              Four stacked holiday divisions battle from Play-In rounds to a 10:00 PM Championship secret ballot. Guests vote live on their phones while the full tournament tree updates automatically on screen.
            </p>
          </div>
          <div class="hero-facts">
            <div>
              <div class="hero-fact-num">4 Divisions</div>
              <div class="hero-fact-label">Comedy Chaos · 90s &amp; Nostalgia · Classics &amp; Rom-Coms · Wildcards &amp; Debates</div>
            </div>
            <div>
              <div class="hero-fact-num">Live Phone Voting</div>
              <div class="hero-fact-label">Scan the QR code — no login needed, change your vote while a round is open</div>
            </div>
            <div>
              <div class="hero-fact-num">1-Page Print</div>
              <div class="hero-fact-label">Prints the complete desktop bracket tree cleanly on one landscape US Letter sheet</div>
            </div>
          </div>
        </div>

        <div class="surface entry-panel">
          <div>
            <h2 style="font-size:1.45rem;color:var(--masters);margin-bottom:14px;">Host or Join Bracket</h2>
            <div class="segmented" role="tablist" aria-label="Bracket entry mode">
              <button type="button" role="tab" aria-selected="${brState.entryMode === 'host'}" class="${brState.entryMode === 'host' ? 'active' : ''}" data-br-entry="host">Host Bracket</button>
              <button type="button" role="tab" aria-selected="${brState.entryMode === 'join'}" class="${brState.entryMode === 'join' ? 'active' : ''}" data-br-entry="join">Join Bracket</button>
            </div>
            ${modeBody}
            ${googleAuthHtml}
          </div>
          <div class="mode-note">
            ${b.NET_MODE === 'firebase'
              ? 'Stored live in Firebase Realtime Database under <span class="mono">/bracket</span>. Guests join anonymously — no sign-in required.'
              : 'Running in <strong>Local Multi-Tab Mode</strong> (<span class="mono">?net=local</span>). Open a second tab with the bracket link to test multi-device voting.'}
          </div>
        </div>
      </section>
    `;
  }

  /* ========================================================================
     RENDERING — DESKTOP TREE NODE & MOBILE CARD
  ======================================================================== */
  function shouldShowGuestVotes(m) {
    // Secret ballot on Championship (r5): hide vote totals for guests until decided
    if (m.round === 'r5' && !m.winner) return false;
    return m.isOpen || !!m.winner;
  }

  function renderDesktopNode(matchId, data, isHostMode) {
    const m = resolveMatchup(matchId, data);
    const showVotes = isHostMode ? true : shouldShowGuestVotes(m);
    const headerStatus = m.winner
      ? (m.isFlipped ? 'Coin Flip' : 'Final')
      : m.isOpen
        ? (m.round === 'r5' && !isHostMode ? 'Secret Ballot' : 'Vote Now')
        : 'Locked';

    const renderTeamRow = (side, team, votes) => {
      const isWinner = m.winner === side;
      const isLoser = m.winner && m.winner !== side;
      const isPicked = !isHostMode && m.myVote === side;
      const canClick = isHostMode ? m.ready : true; // Guests clicking closed matchups get toast
      const cls = [
        'br-node-team',
        (m.isOpen && m.ready) || (isHostMode && m.ready) ? 'can-vote' : '',
        isPicked ? 'is-picked' : '',
        isWinner ? 'is-winner' : '',
        isLoser ? 'is-loser' : ''
      ].filter(Boolean).join(' ');

      const voteLabel = showVotes && team
        ? (m.round === 'r5' && !isHostMode && !m.winner ? '' : String(votes))
        : '';

      return `
        <button type="button" class="${cls}" ${canClick ? '' : 'disabled'} data-br-vote="${escapeHtml(matchId)}" data-br-side="${side}" title="${team ? escapeHtml(team.name) : 'TBD'}">
          <span class="br-node-left">
            <span class="br-node-seed">${team ? team.seed : ''}</span>
            <span class="br-node-title ${team ? '' : 'br-team-tbd'}">${team ? escapeHtml(team.name) : 'TBD'}</span>
          </span>
          <span class="br-node-votes">
            ${isPicked ? '✓ ' : ''}${isWinner ? '★ ' : ''}${voteLabel}
          </span>
        </button>
      `;
    };

    return `
      <div class="br-node ${m.isOpen ? 'is-open' : ''} ${m.winner ? 'is-decided' : ''}" data-match-id="${escapeHtml(matchId)}">
        <div class="br-node-bar">
          <span>${escapeHtml(matchId.toUpperCase())}</span>
          <span>${escapeHtml(headerStatus)}</span>
        </div>
        ${renderTeamRow('a', m.teamA, m.votesA)}
        ${renderTeamRow('b', m.teamB, m.votesB)}
      </div>
    `;
  }

  function renderDesktopBracketTree(data, hiddenOnScreen) {
    const meta = data.meta;
    const r1 = getRoundMeta(data, 'r1');
    const r2 = getRoundMeta(data, 'r2');
    const r3 = getRoundMeta(data, 'r3');
    const r4 = getRoundMeta(data, 'r4');
    const r5 = getRoundMeta(data, 'r5');
    const champM = resolveMatchup('champ', data);
    const champTeam = champM.winner === 'a' ? champM.teamA : champM.winner === 'b' ? champM.teamB : null;

    const renderLeftDiv = (divId, piIds, sIds, fId) => `
      <div class="br-division">
        <div class="br-div-title">${escapeHtml(getDivName(data, divId))}</div>
        <div class="br-div-grid">
          <div class="br-col br-col-pi">
            <div class="br-slot">${renderDesktopNode(piIds[0], data, false)}</div>
            <div class="br-slot">${renderDesktopNode(piIds[1], data, false)}</div>
          </div>
          <div class="br-col br-col-s16">
            <div class="br-slot">${renderDesktopNode(sIds[0], data, false)}</div>
            <div class="br-slot">${renderDesktopNode(sIds[1], data, false)}</div>
          </div>
          <div class="br-col br-col-e8">
            <div class="br-slot">${renderDesktopNode(fId, data, false)}</div>
          </div>
        </div>
      </div>
    `;

    const renderRightDiv = (divId, piIds, sIds, fId) => `
      <div class="br-division">
        <div class="br-div-title">${escapeHtml(getDivName(data, divId))}</div>
        <div class="br-div-grid">
          <div class="br-col br-col-e8">
            <div class="br-slot">${renderDesktopNode(fId, data, false)}</div>
          </div>
          <div class="br-col br-col-s16">
            <div class="br-slot">${renderDesktopNode(sIds[0], data, false)}</div>
            <div class="br-slot">${renderDesktopNode(sIds[1], data, false)}</div>
          </div>
          <div class="br-col br-col-pi">
            <div class="br-slot">${renderDesktopNode(piIds[0], data, false)}</div>
            <div class="br-slot">${renderDesktopNode(piIds[1], data, false)}</div>
          </div>
        </div>
      </div>
    `;

    return `
      <div class="br-desktop-wrap" ${hiddenOnScreen ? 'style="display:none;"' : ''}>
        <div class="br-print-header">
          <h1 class="br-print-title">${escapeHtml(meta.title || 'KITSCHMAS 2026 Bracket')}</h1>
          <div class="br-print-sub">${escapeHtml(meta.subtitle || '')} · Room ${escapeHtml(meta.code)}</div>
        </div>

        <div class="br-tree-headers">
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r1.name)}</div><div class="br-col-head-time">${escapeHtml(r1.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r2.name)}</div><div class="br-col-head-time">${escapeHtml(r2.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r3.name)}</div><div class="br-col-head-time">${escapeHtml(r3.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r4.name)}</div><div class="br-col-head-time">${escapeHtml(r4.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r5.name)}</div><div class="br-col-head-time">${escapeHtml(r5.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r4.name)}</div><div class="br-col-head-time">${escapeHtml(r4.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r3.name)}</div><div class="br-col-head-time">${escapeHtml(r3.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r2.name)}</div><div class="br-col-head-time">${escapeHtml(r2.time)}</div></div>
          <div class="br-col-head"><div class="br-col-head-name">${escapeHtml(r1.name)}</div><div class="br-col-head-time">${escapeHtml(r1.time)}</div></div>
        </div>

        <div class="br-tree-canvas">
          <!-- Left Half: d1 (Comedy Chaos) + d3 (Classics & Rom-Coms) -> sf1 -->
          <div class="br-half is-left">
            <div class="br-half-divs">
              ${renderLeftDiv('d1', ['pi1', 'pi2'], ['s1', 's2'], 'f1')}
              ${renderLeftDiv('d3', ['pi5', 'pi6'], ['s5', 's6'], 'f3')}
            </div>
            <div class="br-col br-col-sf">
              <div class="br-slot">${renderDesktopNode('sf1', data, false)}</div>
            </div>
          </div>

          <!-- Center: Championship + Champion Box -->
          <div class="br-center-col">
            <div class="br-center-slot">
              ${renderDesktopNode('champ', data, false)}
            </div>
            <div class="br-champ-trophy">
              <div class="br-champ-trophy-label">Champion</div>
              <div class="br-champ-trophy-name">${champTeam ? escapeHtml(champTeam.name) : 'TBD'}</div>
            </div>
          </div>

          <!-- Right Half: sf2 <- d2 (90s & Nostalgia) + d4 (Wildcards & Debates) -->
          <div class="br-half is-right">
            <div class="br-col br-col-sf">
              <div class="br-slot">${renderDesktopNode('sf2', data, false)}</div>
            </div>
            <div class="br-half-divs">
              ${renderRightDiv('d2', ['pi3', 'pi4'], ['s3', 's4'], 'f2')}
              ${renderRightDiv('d4', ['pi7', 'pi8'], ['s7', 's8'], 'f4')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderMobileMatchCard(matchId, data, isHostMode) {
    const m = resolveMatchup(matchId, data);
    const showVotes = isHostMode ? true : shouldShowGuestVotes(m);
    const statusText = m.winner
      ? (m.isFlipped ? 'Final · Coin Flip' : 'Final')
      : m.isOpen
        ? (m.round === 'r5' && !isHostMode ? 'Open · Secret Ballot' : 'Voting Open')
        : m.ready
          ? 'Closed'
          : 'Waiting on earlier round';

    const renderTeamBtn = (side, team, votes) => {
      const isWinner = m.winner === side;
      const isLoser = m.winner && m.winner !== side;
      const isPicked = !isHostMode && m.myVote === side;
      const cls = [
        'br-team-btn',
        (m.isOpen && m.ready) || (isHostMode && m.ready) ? 'can-vote' : '',
        isPicked ? 'is-picked' : '',
        isWinner ? 'is-winner' : '',
        isLoser ? 'is-loser' : ''
      ].filter(Boolean).join(' ');

      const countStr = showVotes && team ? `${votes} ${votes === 1 ? 'vote' : 'votes'}` : '';

      return `
        <button type="button" class="${cls}" data-br-vote="${escapeHtml(matchId)}" data-br-side="${side}" ${isHostMode ? 'data-br-host-pick="1"' : ''}>
          <span class="br-team-left">
            <span class="br-seed">${team ? team.seed : '—'}</span>
            <span class="br-team-name ${team ? '' : 'br-team-tbd'}">${team ? escapeHtml(team.name) : 'Waiting for winner'}</span>
          </span>
          <span class="br-team-right">
            ${isPicked ? '<span class="br-vote-mark">Your Vote ✓</span>' : ''}
            ${isWinner ? '<span class="br-win-mark">Winner ★</span>' : ''}
            ${countStr ? `<span class="br-vote-count">${escapeHtml(countStr)}</span>` : ''}
          </span>
        </button>
      `;
    };

    return `
      <div class="br-match-card ${m.isOpen ? 'is-open' : ''} ${m.winner ? 'is-decided' : ''}" data-match-id="${escapeHtml(matchId)}">
        <div class="br-match-head">
          <span class="mono" style="font-weight:700;">${escapeHtml(matchId.toUpperCase())}${m.div ? ` · ${escapeHtml(getDivName(data, m.div))}` : ''}</span>
          <span>${escapeHtml(statusText)}</span>
        </div>
        ${renderTeamBtn('a', m.teamA, m.votesA)}
        ${renderTeamBtn('b', m.teamB, m.votesB)}
      </div>
    `;
  }

  function renderMobileRoundList(data) {
    const shortLabels = { r1: 'Play-In', r2: 'Sweet 16', r3: 'Elite 8', r4: 'Final Four', r5: 'Final' };
    const filterButtons = `
      <div class="br-round-pills" role="tablist" aria-label="Filter bracket rounds">
        <button type="button" class="br-round-tab ${brState.mobileRoundFilter === 'all' ? 'active' : ''}" data-br-rfilter="all">All Rounds</button>
        ${ROUND_ORDER.map((rId) => {
          const hasOpen = ROUND_MATCHUPS[rId].some((id) => data.open && data.open[id] === true);
          return `<button type="button" class="br-round-tab ${brState.mobileRoundFilter === rId ? 'active' : ''} ${hasOpen ? 'has-open' : ''}" data-br-rfilter="${rId}">${shortLabels[rId]}${hasOpen ? ' · Live' : ''}</button>`;
        }).join('')}
      </div>
    `;

    const roundsToRender = brState.mobileRoundFilter === 'all' ? ROUND_ORDER : [brState.mobileRoundFilter];
    const sections = roundsToRender.map((rId) => {
      const rm = getRoundMeta(data, rId);
      const ids = ROUND_MATCHUPS[rId];
      const openCount = ids.filter((id) => data.open && data.open[id] === true).length;
      const doneCount = ids.filter((id) => data.winners && data.winners[id]).length;
      return `
        <section class="br-mobile-round">
          <div class="br-mobile-round-head">
            <h2 class="br-mobile-round-title">${escapeHtml(rm.name)}</h2>
            <div class="br-mobile-round-meta mono">${escapeHtml(rm.time)} · ${openCount > 0 ? `${openCount} open` : `${doneCount}/${ids.length} decided`}</div>
          </div>
          ${ids.map((id) => renderMobileMatchCard(id, data, false)).join('')}
        </section>
      `;
    }).join('');

    return `
      <div class="br-mobile-view">
        ${filterButtons}
        ${sections}
      </div>
    `;
  }

  /* ========================================================================
     RENDERING — HOST ADMIN VIEW
  ======================================================================== */
  function renderHostAdminPanel(data) {
    const b = getBridge();
    const code = data.meta.code;
    const shareUrl = buildBracketShareUrl(code);
    const qrSvg = b.QRCodeSVG.encode(shareUrl);
    const totalOpen = MATCHUPS.filter((m) => data.open && data.open[m.id] === true).length;

    const coinFlipBanner = brState.lastCoinFlips.length > 0
      ? `
        <div class="br-coinflip-banner" role="status">
          <strong>Coin flip tiebreaker${brState.lastCoinFlips.length > 1 ? 's' : ''}:</strong>
          ${brState.lastCoinFlips.map((f) => `<span class="mono">${escapeHtml(f.id.toUpperCase())}</span> → <strong>${escapeHtml(f.winnerName)}</strong> (tied ${escapeHtml(f.score)})`).join(' · ')}
        </div>
      `
      : '';

    const roundRowsHtml = ROUND_ORDER.map((rId) => {
      const rm = getRoundMeta(data, rId);
      const ids = ROUND_MATCHUPS[rId];
      const openCount = ids.filter((id) => data.open && data.open[id] === true).length;
      const decidedCount = ids.filter((id) => data.winners && data.winners[id]).length;
      const readyCount = ids.filter((id) => resolveMatchup(id, data).ready).length;
      const missingCount = ids.length - readyCount;

      return `
        <div class="br-round-ctrl-row ${openCount > 0 ? 'is-open' : ''}">
          <div class="br-round-ctrl-info">
            <div class="br-round-ctrl-name">${escapeHtml(rm.name)}</div>
            <div class="br-round-ctrl-meta mono">
              ${escapeHtml(rm.time)} · ${openCount > 0 ? `${openCount} open` : `${decidedCount}/${ids.length} decided`}${missingCount > 0 ? ` · waiting on ${missingCount} earlier` : ''}
            </div>
          </div>
          <div class="br-round-ctrl-btns">
            <button type="button" class="btn btn-primary btn-sm" data-br-open-round="${rId}">
              Open round for voting
            </button>
            <button type="button" class="btn btn-gold btn-sm" data-br-close-round="${rId}" ${openCount === 0 ? 'disabled' : ''}>
              Close round and set winners
            </button>
          </div>
        </div>
      `;
    }).join('');

    let mainHostBody = '';
    if (brState.hostSection === 'rounds') {
      const matchBoardHtml = ROUND_ORDER.map((rId) => {
        const rm = getRoundMeta(data, rId);
        const ids = ROUND_MATCHUPS[rId];
        return `
          <div style="margin-top:20px;">
            <div style="display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:10px;padding-bottom:6px;border-bottom:1px solid var(--border);">
              <h3 style="font-size:1.05rem;color:var(--masters);">${escapeHtml(rm.name)}</h3>
              <span class="mono" style="font-size:0.78rem;color:var(--muted);">Tap any team to set winner manually</span>
            </div>
            <div class="br-admin-match-grid">
              ${ids.map((id) => renderMobileMatchCard(id, data, true)).join('')}
            </div>
          </div>
        `;
      }).join('');

      mainHostBody = `
        <div class="surface surface-pad">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;">
            <div>
              <h2 style="font-size:1.3rem;color:var(--masters);">Round Controls</h2>
              <div style="font-size:0.84rem;color:var(--muted);">Open and close voting round by round, or tap any team below to set a winner by hand.</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button type="button" class="btn btn-outline btn-sm" id="brBtnCloseAll" ${totalOpen === 0 ? 'disabled' : ''}>Close all voting</button>
              <button type="button" class="btn btn-danger btn-sm" id="brBtnResetAsk">Reset bracket</button>
            </div>
          </div>
          ${coinFlipBanner}
          <div class="br-round-ctrl-list">
            ${roundRowsHtml}
          </div>
          ${matchBoardHtml}
        </div>
      `;
    } else {
      if (!brState.setupDraft) initSetupDraft();
      const d = brState.setupDraft;
      const errHtml = brState.setupErrors.length > 0
        ? `<div class="form-feedback" role="alert">${brState.setupErrors.map((e) => `<div>${escapeHtml(e)}</div>`).join('')}</div>`
        : '';

      mainHostBody = `
        <div class="surface surface-pad">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;">
            <div>
              <h2 style="font-size:1.3rem;color:var(--masters);">Event Setup</h2>
              <div style="font-size:0.84rem;color:var(--muted);">Edit event title, round schedule, division names, and seed lists (exactly 6 movies per division, one per line).</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="brBtnSaveSetup">Save Event Setup</button>
          </div>

          ${errHtml}

          <div class="br-setup-grid" style="margin-bottom:18px;">
            <div>
              <label class="field-label" for="brSetupTitle">Event Title</label>
              <input id="brSetupTitle" class="input" type="text" maxlength="80" value="${escapeHtml(d.title)}" />
            </div>
            <div>
              <label class="field-label" for="brSetupSubtitle">Subtitle</label>
              <input id="brSetupSubtitle" class="input" type="text" maxlength="140" value="${escapeHtml(d.subtitle)}" />
            </div>
          </div>

          <h3 style="font-size:1.05rem;color:var(--masters);margin-bottom:10px;">Round Names &amp; Times</h3>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:20px;">
            ${ROUND_ORDER.map((rId) => `
              <div class="br-setup-grid">
                <div>
                  <label class="field-label" for="brRoundName_${rId}">${rId.toUpperCase()} Name</label>
                  <input id="brRoundName_${rId}" class="input" type="text" maxlength="60" data-br-rname="${rId}" value="${escapeHtml(d.rounds[rId].name)}" />
                </div>
                <div>
                  <label class="field-label" for="brRoundTime_${rId}">${rId.toUpperCase()} Time</label>
                  <input id="brRoundTime_${rId}" class="input" type="text" maxlength="40" data-br-rtime="${rId}" value="${escapeHtml(d.rounds[rId].time)}" />
                </div>
              </div>
            `).join('')}
          </div>

          <h3 style="font-size:1.05rem;color:var(--masters);margin-bottom:10px;">Divisions &amp; Seeds (6 Movies Each)</h3>
          <div class="br-setup-grid">
            ${DIV_ORDER.map((dId) => {
              const lines = (d.divisions[dId].seedsText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              const badCount = lines.length !== 6;
              return `
                <div style="padding:12px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--cream);">
                  <div style="margin-bottom:8px;">
                    <label class="field-label" for="brDivName_${dId}">Division ${dId.slice(1)} Name</label>
                    <input id="brDivName_${dId}" class="input" type="text" maxlength="60" data-br-dname="${dId}" value="${escapeHtml(d.divisions[dId].name)}" />
                  </div>
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:baseline;">
                      <label class="field-label" for="brDivSeeds_${dId}">Seeds 1–6 (one per line)</label>
                      <span class="mono" style="font-size:0.76rem;font-weight:700;color:${badCount ? 'var(--crimson)' : 'var(--fairway)'};">${lines.length}/6 seeds</span>
                    </div>
                    <textarea id="brDivSeeds_${dId}" class="br-textarea ${badCount ? 'has-error' : ''}" data-br-dseeds="${dId}">${escapeHtml(d.divisions[dId].seedsText)}</textarea>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="margin-top:16px;display:flex;justify-content:flex-end;gap:10px;">
            <button type="button" class="btn btn-outline btn-sm" id="brBtnReloadSetup">Discard Edits</button>
            <button type="button" class="btn btn-primary" id="brBtnSaveSetupBottom">Save Event Setup</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="br-host-panel">
        <div class="br-host-grid">
          <div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
              <button type="button" class="btn ${brState.hostSection === 'rounds' ? 'btn-primary' : 'btn-outline'} btn-sm" data-br-host-sec="rounds">Round Controls &amp; Live Votes</button>
              <button type="button" class="btn ${brState.hostSection === 'setup' ? 'btn-primary' : 'btn-outline'} btn-sm" data-br-host-sec="setup">Event Setup &amp; Seeds</button>
            </div>
            ${mainHostBody}
          </div>

          <aside class="surface-clubhouse surface-pad">
            <div style="font-size:0.84rem;color:rgba(250,247,240,0.75);">Bracket Join Code</div>
            <div class="room-code-display">${escapeHtml(code)}</div>
            <p style="margin:0;color:rgba(250,247,240,0.84);font-size:0.9rem;">
              Guests scan the QR code or open the link on their phone to vote live — no login required.
            </p>
            <div class="qr-wrap">
              <div class="qr-box">${qrSvg}</div>
              <div style="min-width:0;flex:1;">
                <div style="font-size:0.82rem;color:rgba(250,247,240,0.72);margin-bottom:6px;">Shareable Link</div>
                <div class="mono" style="font-size:0.76rem;color:var(--cream);word-break:break-all;margin-bottom:12px;opacity:0.9;">
                  ${escapeHtml(shareUrl)}
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;">
                  <button type="button" class="btn btn-gold btn-sm" id="brBtnCopyLink">Copy Link</button>
                  <button type="button" class="btn btn-header-ghost btn-sm" id="brBtnPrintHost">Print bracket</button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  /* ========================================================================
     RENDERING — ACTIVE BRACKET WORKSPACE
  ======================================================================== */
  function renderActiveBracket() {
    const data = brState.data;
    const b = getBridge();
    const hostCapable = isHostOf(data);
    const status = computeStatusSummary(data);
    const authUser = b.getAuthUser ? b.getAuthUser() : null;

    const statusBarHtml = `
      <div class="br-status-bar ${status.kind === 'open' ? 'is-open' : status.kind === 'champion' ? 'is-champion' : ''}" role="status" aria-live="polite">
        <div class="br-status-main">
          ${status.kicker ? `<span class="br-status-kicker">${escapeHtml(status.kicker)}</span><span aria-hidden="true">·</span>` : ''}
          <span>${escapeHtml(status.primary)}</span>
        </div>
        <div class="br-status-sub">${escapeHtml(status.secondary)}</div>
      </div>
    `;

    const toolbarHtml = `
      <div class="br-toolbar">
        <div class="meta-strip">
          <span>Bracket <strong class="mono">${escapeHtml(data.meta.code)}</strong></span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span>${hostCapable ? 'Host Access' : 'Guest Voter'}</span>
        </div>
        <div class="br-toolbar-actions">
          ${hostCapable ? `
            <div class="br-view-switch" role="tablist" aria-label="Bracket view">
              <button type="button" role="tab" class="${brState.subView === 'host' ? 'active' : ''}" data-br-subview="host">Host Controls</button>
              <button type="button" role="tab" class="${brState.subView === 'guest' ? 'active' : ''}" data-br-subview="guest">Bracket View</button>
            </div>
          ` : (b.NET_MODE === 'firebase' && !authUser ? `
            <button type="button" class="btn btn-outline btn-sm" id="brBtnHostSignIn">Host Sign-In</button>
          ` : '')}
          <button type="button" class="btn btn-outline btn-sm" id="brBtnPrint">Print bracket</button>
        </div>
      </div>
    `;

    const headerHtml = `
      <div class="br-event-header">
        <div>
          <h1 class="br-event-title">${escapeHtml(data.meta.title || 'KITSCHMAS 2026 Bracket')}</h1>
          ${data.meta.subtitle ? `<p class="br-event-subtitle">${escapeHtml(data.meta.subtitle)}</p>` : ''}
        </div>
      </div>
    `;

    const resetModalHtml = brState.confirmResetOpen
      ? `
        <div class="br-confirm-backdrop" id="brResetModal" role="dialog" aria-modal="true" aria-labelledby="brResetTitle">
          <div class="br-confirm-modal">
            <h2 id="brResetTitle" style="font-size:1.3rem;color:var(--masters);margin-bottom:8px;">Reset Bracket?</h2>
            <p style="margin:0 0 18px;font-size:0.92rem;color:var(--muted);">
              This clears every winner, closes all open voting, and deletes all recorded votes for Bracket <strong class="mono">${escapeHtml(data.meta.code)}</strong>. Your title, rounds, and seed lists stay intact.
            </p>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button type="button" class="btn btn-outline btn-sm" id="brBtnResetCancel">Cancel</button>
              <button type="button" class="btn btn-danger btn-sm" id="brBtnResetConfirm">Yes, Reset Bracket</button>
            </div>
          </div>
        </div>
      `
      : '';

    const showHost = hostCapable && brState.subView === 'host';

    return `
      ${toolbarHtml}
      ${headerHtml}
      ${statusBarHtml}
      ${showHost ? renderHostAdminPanel(data) : ''}
      ${showHost ? '' : renderMobileRoundList(data)}
      ${renderDesktopBracketTree(data, showHost)}
      ${resetModalHtml}
    `;
  }

  /* ========================================================================
     EVENT BINDINGS
  ======================================================================== */
  function bindEvents(root) {
    const b = getBridge();

    root.querySelectorAll('[data-br-entry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        brState.entryMode = btn.getAttribute('data-br-entry');
        brState.formError = '';
        refreshUI();
      });
    });

    const btnCreate = root.querySelector('#brBtnCreateEvent');
    if (btnCreate) btnCreate.addEventListener('click', createBracketEvent);

    const joinIn = root.querySelector('#brJoinCodeInput');
    const btnOpen = root.querySelector('#brBtnOpenEvent');
    if (joinIn) {
      joinIn.addEventListener('input', () => {
        brState.prefillCode = normalizeCode(joinIn.value);
        joinIn.value = brState.prefillCode;
      });
      joinIn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && btnOpen) btnOpen.click();
      });
    }
    if (btnOpen && joinIn) {
      btnOpen.addEventListener('click', () => openBracketByCode(joinIn.value, true));
    }

    const gIn = root.querySelector('#brBtnGoogleIn') || root.querySelector('#brBtnHostSignIn');
    if (gIn && b.signInWithGoogle) {
      gIn.addEventListener('click', async () => {
        await b.signInWithGoogle();
        if (brState.data && isHostOf(brState.data)) {
          brState.subView = 'host';
          saveBracketSession(brState.code, 'host');
          refreshUI();
        }
      });
    }
    const gOut = root.querySelector('#brBtnGoogleOut');
    if (gOut && b.signOutGoogle) gOut.addEventListener('click', b.signOutGoogle);

    root.querySelectorAll('[data-br-subview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        brState.subView = btn.getAttribute('data-br-subview');
        if (brState.code) saveBracketSession(brState.code, brState.subView);
        refreshUI();
      });
    });

    root.querySelectorAll('[data-br-host-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        brState.hostSection = btn.getAttribute('data-br-host-sec');
        if (brState.hostSection === 'setup') initSetupDraft();
        refreshUI();
      });
    });

    root.querySelectorAll('[data-br-rfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        brState.mobileRoundFilter = btn.getAttribute('data-br-rfilter');
        refreshUI();
      });
    });

    const doPrint = () => window.print();
    const btnPrint = root.querySelector('#brBtnPrint');
    if (btnPrint) btnPrint.addEventListener('click', doPrint);
    const btnPrintHost = root.querySelector('#brBtnPrintHost');
    if (btnPrintHost) btnPrintHost.addEventListener('click', doPrint);

    const btnCopy = root.querySelector('#brBtnCopyLink');
    if (btnCopy && brState.data) {
      btnCopy.addEventListener('click', async () => {
        const url = buildBracketShareUrl(brState.data.meta.code);
        try {
          await navigator.clipboard.writeText(url);
          b.showToast('Bracket link copied!');
        } catch {
          b.showToast('Link: ' + url);
        }
      });
    }

    // Guest vote OR Host manual winner click
    root.querySelectorAll('[data-br-vote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const matchId = btn.getAttribute('data-br-vote');
        const side = btn.getAttribute('data-br-side');
        const isHostPick = btn.hasAttribute('data-br-host-pick');
        if (isHostPick && brState.data && isHostOf(brState.data)) {
          hostSetManualWinner(matchId, side);
        } else {
          castGuestVote(matchId, side);
        }
      });
    });

    // Host round open/close buttons
    root.querySelectorAll('[data-br-open-round]').forEach((btn) => {
      btn.addEventListener('click', () => hostOpenRound(btn.getAttribute('data-br-open-round')));
    });
    root.querySelectorAll('[data-br-close-round]').forEach((btn) => {
      btn.addEventListener('click', () => hostCloseRoundAndSetWinners(btn.getAttribute('data-br-close-round')));
    });

    const btnCloseAll = root.querySelector('#brBtnCloseAll');
    if (btnCloseAll) btnCloseAll.addEventListener('click', hostCloseAllVoting);

    const btnResetAsk = root.querySelector('#brBtnResetAsk');
    if (btnResetAsk) {
      btnResetAsk.addEventListener('click', () => {
        brState.confirmResetOpen = true;
        refreshUI();
      });
    }

    const btnResetCancel = root.querySelector('#brBtnResetCancel');
    if (btnResetCancel) {
      btnResetCancel.addEventListener('click', () => {
        brState.confirmResetOpen = false;
        refreshUI();
      });
    }

    const btnResetConfirm = root.querySelector('#brBtnResetConfirm');
    if (btnResetConfirm) btnResetConfirm.addEventListener('click', hostResetBracketConfirmed);

    const resetBackdrop = root.querySelector('#brResetModal');
    if (resetBackdrop) {
      resetBackdrop.addEventListener('click', (e) => {
        if (e.target === resetBackdrop) {
          brState.confirmResetOpen = false;
          refreshUI();
        }
      });
    }

    // Event Setup inputs
    if (brState.setupDraft) {
      const tIn = root.querySelector('#brSetupTitle');
      if (tIn) tIn.addEventListener('input', () => { brState.setupDraft.title = tIn.value; });
      const sIn = root.querySelector('#brSetupSubtitle');
      if (sIn) sIn.addEventListener('input', () => { brState.setupDraft.subtitle = sIn.value; });

      root.querySelectorAll('[data-br-rname]').forEach((el) => {
        el.addEventListener('input', () => {
          brState.setupDraft.rounds[el.getAttribute('data-br-rname')].name = el.value;
        });
      });
      root.querySelectorAll('[data-br-rtime]').forEach((el) => {
        el.addEventListener('input', () => {
          brState.setupDraft.rounds[el.getAttribute('data-br-rtime')].time = el.value;
        });
      });
      root.querySelectorAll('[data-br-dname]').forEach((el) => {
        el.addEventListener('input', () => {
          brState.setupDraft.divisions[el.getAttribute('data-br-dname')].name = el.value;
        });
      });
      root.querySelectorAll('[data-br-dseeds]').forEach((el) => {
        el.addEventListener('input', () => {
          const dId = el.getAttribute('data-br-dseeds');
          brState.setupDraft.divisions[dId].seedsText = el.value;
          const count = el.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).length;
          el.classList.toggle('has-error', count !== 6);
          const counter = el.parentElement && el.parentElement.querySelector('.mono');
          if (counter) {
            counter.textContent = `${count}/6 seeds`;
            counter.style.color = count !== 6 ? 'var(--crimson)' : 'var(--fairway)';
          }
        });
      });
    }

    const btnSave1 = root.querySelector('#brBtnSaveSetup');
    if (btnSave1) btnSave1.addEventListener('click', hostSaveSetup);
    const btnSave2 = root.querySelector('#brBtnSaveSetupBottom');
    if (btnSave2) btnSave2.addEventListener('click', hostSaveSetup);
    const btnReload = root.querySelector('#brBtnReloadSetup');
    if (btnReload) {
      btnReload.addEventListener('click', () => {
        initSetupDraft();
        refreshUI();
      });
    }
  }

  /* ========================================================================
     PUBLIC API EXPOSED TO index.html
  ======================================================================== */
  window.KitschmasBracket = {
    hasActiveEvent() {
      return !!(brState.code && brState.data);
    },
    hasUrlBracketParam() {
      return !!brState.prefillCode;
    },
    leaveBracket,
    openHostCreate() {
      brState.entryMode = 'host';
      brState.formError = '';
      if (brState.code && brState.data) {
        if (isHostOf(brState.data)) brState.subView = 'host';
      }
    },
    async restoreOrAutoJoin() {
      if (brState.prefillCode) {
        await openBracketByCode(brState.prefillCode, false);
        return;
      }
      const saved = readBracketSession();
      if (saved && saved.code) {
        await openBracketByCode(saved.code, saved.subView === 'host');
      }
    },
    render(rootEl) {
      rootEl.innerHTML = brState.data ? renderActiveBracket() : renderBracketEntry();
      bindEvents(rootEl);
    }
  };
})();
