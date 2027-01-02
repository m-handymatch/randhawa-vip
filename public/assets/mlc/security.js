// Security (Dec 31): a screen opened from the Tools panel. Plain advice, what the site really does, and why the public and private pages differ.
// Every line under "What we do", "Public page" and "Private page" describes how the site works today: change it here when that changes.
(function () {
  'use strict';
  var S = [
    ['you', 'Stay safe', 'What we recommend', [
      ['Use a password you use nowhere else', 'If another site is broken into, that password won’t open this one. Longer is better: three or four random words work well.'],
      ['Turn on 2-step sign-in for your email', 'Anyone who gets into your email could reset your password here.'],
      ['Keep the most sensitive things elsewhere', 'Passwords, Social Security numbers and full card or bank numbers don’t belong in notes, messages or costs. Use a password manager.'],
      ['Sign out on shared computers', 'You stay signed in on a device until you sign out.'],
      ['Be wary of urgent messages', 'We never ask for your password, a code or a payment in a message. Don’t open links you weren’t expecting.'],
      ['Only accept friends you know', 'Friends can chat with you and see the photos and notes you share with them.']]],
    ['us', 'What we do', 'What this site follows', [
      ['Each member’s data is locked to that member', 'The database itself checks who is asking, every time, so a mistake on a page can’t open it to someone else.'],
      ['Private unless you share it', 'New costs, notes, links and private calendar entries start as yours alone.'],
      ['Your password is stored scrambled', 'Our sign-in provider, Supabase, keeps it in a form nobody can read, including us.'],
      ['Connections are encrypted', 'What you send can’t be read on the way, even on public Wi-Fi.'],
      ['Dropped files stay on your device', 'Receipts and bank files are read in your browser. Only the costs you approve are saved.'],
      ['No ads and no selling your data', 'We don’t log which pages you look at.'],
      ['You can delete your account any time', 'Account has a button that deletes your account, page, messages and photos for good.'],
      ['One honest limit', 'Your data is protected, but it is stored on our service and isn’t end-to-end encrypted like some chat apps. That’s why we say to keep the most sensitive things elsewhere.']]],
    ['pub', 'Public page', 'Why you have one: so neighbors can find you and get in touch', [
      ['Anyone can see it', 'You don’t have to sign in to open it, and search engines can list it. Only put there what you’d tell a stranger.'],
      ['You choose what shows', 'Each public section has Share or Hide. The eye in the menu shows which it is.'],
      ['A general area, not your address', 'The map point is rounded to roughly half a mile, so it shows the neighborhood and not your home.'],
      ['Think before adding dates', 'Public calendar events can tell people when you’re out. Keep trips on the private calendar.'],
      ['Notes from visitors come to you', 'They show in your Messages, not on the page. The site’s administrator can also see them.']]],
    ['me', 'Private page', 'Why you have one: a place for your own things, away from what neighbors see', [
      ['It opens only when you’re signed in', 'Everything below the line “Only you can see this” stays off your public page.'],
      ['Only you', 'Private calendar, your notes, saved links, and Costs & Expenses. My Favorite Places too, until you choose to share it.'],
      ['You and one friend', 'Chats can be read by the two people in them.'],
      ['Friends you pick', 'A shared note or photo is seen only by friends, and stops when you stop sharing or remove them. They could still have kept a copy.']]]];
  function e(s) { return s.replace(/&/g, '&amp;'); }
  var IC = { you: 'check', us: 'lock', pub: 'globe', me: 'home' }, CO = { you: 'c-cost', us: 'c-sec', pub: 'c-pub', me: 'c-cal' };
  window.MLCSecurity = {
    show: function (el, ctx) {
      if (el.firstChild) return;
      el.innerHTML = '<div class="ct-x"><button type="button" class="btn ghost sm" data-tab="home">' + ctx.ic('x') + 'Close</button></div><div class="sc">' + S.map(function (s) { return '<section class="card"><div class="cardhead"><h2><span class="ci ' + CO[s[0]] + '">' + ctx.ic(IC[s[0]]) + '</span>' + s[1] + '</h2></div><p class="sc-w">' + e(s[2]) + '</p><ul>' + s[3].map(function (r) { return '<li><b>' + e(r[0]) + '</b><span>' + e(r[1]) + '</span></li>'; }).join('') + '</ul></section>'; }).join('') + '</div>';
      el.querySelector('[data-tab=home]').addEventListener('click', function () { setTimeout(function () { var h = document.getElementById('h-blank'); if (h && h.offsetParent) h.scrollIntoView({ block: 'center' }); }, 60); });
    }
  };
})();
