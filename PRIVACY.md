# Privacy Notice

*Last updated: 2026*

This notice explains what information is collected when you use this form,
how it is stored, who can see it, and what your rights are.

---

## Who is the data controller

This family tree project is run by Prajay Patel, reachable at
**[bhakta.family.tree@gmail.com]**. There is no company or organisation involved —
this is a personal project for family use.

---

## What information is collected

When you submit the form, the following may be collected:

- Your name and email address (as the person submitting)
- Names, dates of birth, places of birth, and dates of death for the family
  members you describe
- Village or ancestral origin
- Country of emigration
- The town or country someone currently lives in (never a street address)
- Optionally, how a name is written in Gujarati script
- Gotra (patrilineal clan)
- Relationship terms (e.g. Masi, Dada) describing how people are connected
- Any notes or stories you choose to add

On the main form, only your own name and the first name of each person you add
are required. When you update someone from the tree, your name and email are
optional, and you can leave both blank to send the update anonymously. Every
other field is optional — fill in only what you are comfortable sharing.

---

## How information is stored

Your submission travels directly from your browser to a private Google Sheet
using an encrypted (HTTPS) connection. It does not pass through or touch this
GitHub repository at any point.

Until you submit, an unfinished form is kept only in the browser on the device
you are using, so that you can carry on later. It is removed when you submit,
when you choose "Delete it", or after two weeks.

The same Google Sheet also holds a combined list with one row per person, made
from the submissions. It leaves out submitters' names and email addresses.

The Google Sheet is:
- Stored in the curator's personal Google Drive
- Not shared with anyone else
- Not publicly accessible
- Subject to Google's own [privacy policy](https://policies.google.com/privacy)

A local copy of the data is maintained on the curator's personal computer for
processing. This local copy is not uploaded to any cloud service other than the
Google Sheet described above.

---

## Who can see your information

Only the tree curator (Prajay Patel) can access the raw submissions.

The processed family tree is published on this website in two tiers:

- **Public — anyone visiting the site.** Enough to recognise who someone is:
  names and nickname (in English and Gujarati script; middle names are in the
  published file for searching, though the site doesn't show them), gender,
  birth and death **year**, village (gaam), gotra, country emigrated to, and
  family links. On the family map, birthplaces and
  homes appear by country only.
- **Family details — only with the family passphrase.** This part is optional
  and is only on the site if the curator publishes it. Full dates of birth
  and death, maiden names, town-level birthplace and current home, and notes.
  These are stored in a separate file encrypted with AES-256 (the same
  standard banks use); the key is derived from a passphrase the curator shares
  privately with a few family members. Without the passphrase the file cannot
  be read. Once entered, the details stay visible only in that browser tab
  until it is closed, and the passphrase itself is never saved.

Never published at all: submitters' names and email addresses, submission
timestamps, and the curator's internal matching information.

If you would prefer certain information not appear on the site, please note
this when submitting or contact the curator directly.

---

## Dates of birth

- **On the public site**, everyone's dates appear as a **year** only. An
  exact date of birth alongside a full name is commonly used to verify
  identity (banks, government services, etc.), and so is a mother's maiden
  name — so neither is ever in the public data.
- **With the family passphrase**, full dates are shown (for a deceased person
  this is standard genealogical practice; for a living person it is limited
  to the few family members who hold the passphrase).
- The "Add / update info" button only ever passes a birth **year** in its
  link, even when family details are unlocked, because links can end up in
  browser history.

### The family map (`map.html`)

The map shows villages of origin, birthplaces, where people settled, and the
routes between them. It adds further protections:

- **Living people are never named on the map** — they are only counted.
- A living person's birthplace or current home is shown at town level only
  when **at least 3 living relatives** share that town; otherwise at state or
  region level when at least 3 share that state or region; otherwise only the
  country is shown.
- Shaded countries, states and districts show only **how many** relatives are
  there, never who.
- Places are only ever a village, town or country — never an address.
- Place names are matched to map positions **offline** (from a built-in list
  derived from GeoNames), so no family place names are sent to any mapping or
  geocoding service.

---

## How long information is kept

Submitted information is kept for as long as the family tree project is active.
There is no automatic deletion schedule. You may request deletion at any time
(see below).

---

## Your rights

Regardless of where you live, you have the right to:

**See your data** — ask the curator to show you everything stored about you
or submitted by you.

**Correct your data** — if any stored information is wrong, the curator will
correct it.

**Delete your data** — if you want your submission removed, the curator will
delete it from the Google Sheet, the curator's records and the current tree, and
confirm when done. Older versions of the published tree stay in this website's
change history on GitHub, and a relative's entry may still mention your name.
Ask the curator if you want those removed as well.

**Object to processing** — if you have concerns about how your information
is being used, contact the curator to discuss.

To exercise any of these rights, email **[bhakta.family.tree@gmail.com]**. Requests
will be responded to within 30 days.

---

## Legal basis for processing (EU/UK GDPR)

This project falls under the personal or household activity exemption in
Article 2(2)(c) of the UK GDPR and EU GDPR. It is operated by a private
individual solely for personal and family purposes, with no commercial
dimension and no disclosure to an indefinite number of persons.

---

## Cookies and tracking

This site uses no cookies, no analytics, no advertising, and no tracking of
any kind. The only external connection made when using this form is to
Google's servers (to receive your submission) and to Google Fonts (to load
the Playfair Display and Inter typefaces). The family map also loads map
images from CARTO's map tile servers; those requests reveal only which part of
the world is being viewed, never any family information. Country, state and
district borders are stored on this site itself.

---

## Changes to this notice

If this notice is updated, the date at the top will change. For significant
changes, the curator will notify family members who have provided an email
address.

---

## Contact

Questions about this notice or your data:
**[bhakta.family.tree@gmail.com]**
