# Privacy Notice

*Last updated: 2026*

This notice explains what information is collected when you use this form,
how it is stored, who can see it, and what your rights are.

---

## Who is the data controller

This family tree project is run by Prajay Patel, Ph.D., reachable at
**[bhakta.family.tree@gmail.com]**. There is no company or organisation involved —
this is a personal project for family use.

---

## What information is collected

When you submit the form, the following may be collected:

- Your name and email address (as the person submitting)
- Names, dates of birth, places of birth, and dates of death for the family
  members you describe
- Village or ancestral origin
- The first country someone moved to
- The town or country someone currently lives in (never a street address)
- Optionally, a photo of the person. The person sending it must confirm it
  is of that person and that they have permission to share it. Photos are
  resized on the sender's device before being sent.
- Optionally, how a name is written in Gujarati script
- Gotra (patrilineal clan)
- Names and birth years of parents, brothers and sisters, spouses and children
- Relationship terms (e.g. Masi, Dada) describing how people are connected
- Optionally, whether a couple is still together (married, divorced or
  separated, widowed, or never married), and which of someone's husbands or
  wives is each child's other parent
- Optionally, whether a child was adopted, and by which parent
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

If you send a family tree file (PDF or GEDCOM), it is emailed to the curator with
the name, email address and note you give. It may name many people and include
full dates and birthplaces. Nothing in it is published until the curator has
checked it and added it to the Google Sheet. From then on it is treated like any
other submission. A PDF may be read with an AI assistant (Claude) to turn the
chart into entries. You can ask for the file to be deleted at any time.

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

Only the tree curator (Prajay Patel, Ph.D.) can access the raw submissions.

The processed family tree is published on this website in two tiers:

- **Public — anyone visiting the site.** Enough to recognise who someone is:
  first name, surname and nickname (in English and Gujarati script), gender,
  birth and death **year**, village (gaam), gotra, first country moved to, and
  family links. When a couple has divorced or either of them married again, or
  when parents were never married, the public tree shows only "previous
  marriage". It doesn't say why or when it ended. Which children belong to
  which marriage, and so who are half-brothers and half-sisters, can be seen
  from the links to their parents. An adopted child is shown like any other
  child. If their birth parents are on the tree as well, all of them are shown
  as parents, without saying who adopted them. On the family map, homes appear by country
  only.
- **Family details — only with the family passphrase.** This part is optional
  and is only on the site if the curator publishes it. Full dates of birth
  and death, middle and maiden names, birthplace, town-level current home,
  how a marriage ended (divorced or separated, one of them died, or never
  married), who was adopted and by whom, and notes.
  These are stored in a separate file encrypted with AES-256 (the same
  standard banks use); the key is derived from a passphrase the curator shares
  privately with a few family members. Without the passphrase the file cannot
  be read. Once entered, the details stay visible only in that browser tab
  until it is closed, and the passphrase itself is never saved.

Never published at all: submitters' names and email addresses, submission
timestamps, and the curator's internal matching information.

**Photos** are kept as a private family archive. They are saved to a private
folder in the curator's Google Drive, the curator looks at and approves each
one, and approved photos are stored on the curator's own computer. Photos are
**not published on this website**, not even in encrypted form. To have a photo
removed from the archive, contact the curator.

If you would prefer certain information not appear on the site, please note
this when submitting or contact the curator directly.

---

## Common security questions

Banks and websites often ask for a full date of birth, a birthplace, a middle
name or a mother's maiden name. None of these are recorded in the public data,
and that includes the file behind the pages, not just what the pages show.

A family tree still gives some things away by its nature. If a mother's own
parents are on the tree, their surname suggests hers before marriage. Birth
years, home villages and nicknames are also public. Avoid using any of these as
a security answer, and contact the curator if you would like something about you
left off.

Versions of the public file published before December 2026 included some middle
names, and they remain in this website's change history on GitHub.

## Dates of birth

- **On the public site**, everyone's dates appear as a **year** only. An
  exact date of birth alongside a full name is commonly used to verify
  identity (banks, government services, etc.), so it is never in the public
  data. The public data does say **whether** a full date of birth is recorded, so
  that the forms can say it is already on file and nobody sends it again. It says
  the same about a full date of death, middle and maiden names, birthplace, home
  town and notes: only that they are recorded, never what they are.
- **With the family passphrase**, full dates are shown (for a deceased person
  this is standard genealogical practice; for a living person it is limited
  to the few family members who hold the passphrase).
- The "Add / update info" button passes only a **name** in its link, because
  links can end up in browser history. The form it opens is filled in from the
  public data, so it never shows full dates, middle or maiden names,
  birthplaces, towns or notes, even when family details are unlocked. It only
  says which of them are already on file. It never says whether someone
  was adopted or how a marriage ended.

### The family map (`map.html`)

The map shows villages of origin, where people settled, and the routes families
took between countries. Birthplaces are added only when family details are unlocked. It adds further protections:

- **Family routes are combined**, country to country, worked out from where
  parents and their children settled. They carry no names or years, and a route
  shared by fewer than 3 relatives isn't given a number.
- **Countries lived in along the way** are kept with the private details. Without
  the passphrase they appear only inside those combined routes, once at least 3
  relatives have given the same country and at least 3 share the whole path.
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
the Playfair Display and Inter typefaces). The family map is drawn entirely
from files stored on this site, so no map service sees what is being viewed.

---

## Changes to this notice

If this notice is updated, the date at the top will change. For significant
changes, the curator will notify family members who have provided an email
address.

---

## Contact

Questions about this notice or your data:
**[bhakta.family.tree@gmail.com]**
