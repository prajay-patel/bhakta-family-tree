# Bhakta Family Tree

A crowd-sourced family tree for the Bhakta family — Leuva Patidar from
South Gujarat, with branches across East Africa, the UK, USA, Canada, and beyond.
Fill in what you know about your relatives and we'll weave it all together.

## Add a family member

**Open the form:** [https://prajay-patel.github.io/bhakta-family-tree](https://prajay-patel.github.io/bhakta-family-tree)

The form works on any phone, tablet, or computer — no account or app needed.

### What to expect

1. **Start with yourself** — fill in your own details first (DOB, village, parents, spouse, children)
2. **Add relatives** — use the relationship picker to add Dada, Dadi, Masi, Kaka, Bhai, Bhen and more
3. **Fill in only what you know** — every field is optional except your own name and each relative's first name. A name, a rough birth year and the village (gaam) are the most useful. Gotra is optional — skip it if unsure.
4. **Add someone else’s relatives** from the same form, such as your Dadi’s brothers and sisters

### Tips

- **Village picker** — every village field, including the father's and mother's, lists all 243 Leuva Patidar villages of South Gujarat with their district. Tap it to browse or type to narrow the list. A village that isn't listed can still be typed in
- **Country of emigration** — a dropdown with all known Bhakta family destinations (Kenya, Uganda, Zambia, UK, USA, Canada…)
- **Gujarati toggle** — the ગુ / EN button in the top right switches all labels to Gujarati script
- **Names in either script** — type names in English letters or in Gujarati. If you type in English, you can also give the Gujarati spelling (a suggestion is offered); if you type in Gujarati, the English spelling is worked out for you
- **Colour schemes** — the colour-dot button in the header opens a palette: pick a preset (Heritage, Saffron, Monsoon, Peacock, Lotus, Night, Midnight, High contrast), tap swatches for individual colours, or type any hex code. Your choice is remembered on that device across every page. The branch colours in the Family and Person views are made from the palette too.
- **Already on the tree?** Start typing a name and choose the person from the list. They are connected exactly, and nobody is added twice
- **Same name, different person?** Choose **a new person** at the end of that list. If you type a name that is already on the tree without choosing, the form asks whether it is the same person
- **The person in between** — for a Masi, Kaka or cousin, the form shows the steps on the tree (you → mother → sister) and asks who is in between if it doesn’t know
- **Named, with no details yet** — parents, brothers, sisters, spouses and children you named are listed under your entries. Tap one to add more about them, or leave them as a name
- **Same village** — for a brother, sister or child, one tap fills in the family’s village
- **Same last name** — one tap for parents, brothers, sisters, husband, wife and children
- **Places** — a town typed without its country gets the country in one tap, so the map can show it, and every country can be chosen
- **Countries along the way** — after the first country someone moved to, add any others they lived in, in order. Each person’s list is kept with the private details; the map only shows them in combined family routes
- **Save, that’s all I know** — stop on any page once you have said what you know about someone
- **Only know a relative’s name?** Add the name and how they are related, and other relatives can add the rest later
- **Nothing gets lost** — an unfinished form is kept on your device for two weeks, and the Back button goes back one step. "Recorded" is only shown once your entries have really been received
- **Not a direct aunt or uncle?** — if you call your mother's cousin Masi, describe it in your own words instead (e.g. "Mom's cousin, called Masi"), then add her parents, so she isn't placed as your mother's sister
- **Confirmation email** — if you give an email address, you'll receive a summary of what you submitted

### Second marriages, half-siblings, step-parents and adoption

- **More than one husband or wife** — add a row for each, and choose whether they are still together, if you know: married, until one of them died, divorced or separated, or never married. Parents who never married go here too
- **Whose child is whose** — once there are two spouses, each child's row asks who their other parent is
- **Half-brothers, half-sisters and step-parents** — under *Show all relationships*, pick them from "Half, step and adopted family". For step-children, use your own words ("step-son")
- **Step-brothers and step-sisters** — in the same group, choose the father's side (his wife's child) or the mother's side (her husband's child), then add their own mother or father. In a list of brothers and sisters, choose "No, step-sibling" under *Do they have the same parents?*
- **Someone already on the tree** — open them and choose **Add / update info**. Their spouses and children are listed, so you can set the same two things. To correct a relative's own details, use **Open their form** beside their name. If someone is linked by mistake, use **Remove** beside their name. The curator checks every removal first. It takes away that link, not the other person's entry. The curator checks a divorce or a different parent before it shows, unless you are that person or sent their entry

- **Adopted children** — add them like any other child and tick **Adopted**. On their own form, tick **Adoptive father** or **Adoptive mother** instead. Tick it only for a parent who adopted them, so a step-father who adopted his wife's son is ticked and she isn't. When adding relatives one by one, "Half, step and adopted family" has adopted son and daughter. The curator checks it first when it is about someone already on the tree, unless that person says it about their own parents

Anyone viewing the tree sees only "previous marriage", and sees an adopted child like any other child. Why a marriage ended, and who was adopted, is for family with the passphrase: it is written beside the name in a person's details.

### Two mothers, two fathers

- **Two moms or two dads** — choose the small link above the parents. Both boxes then say Mother, or both say Father
- Nothing is marked on the tree: both are simply shown as the parents. Their two sides of the family go by the parents' names ("Maya's family through Lata")

### Pets

- **Add a pet** — use **+ Add pet** in the list of children, or choose **Pet** as the relationship when adding relatives one by one. On an entry that is already there, tick **This is a pet**
- Choose **Dog**, **Cat** or **Other pet**. Each has its own paw print: a dog's has claws, a cat's is round without them
- If a pet has died, add **Year they died** beside it in its owner's list, on the main form or under **Add / update info**. For the full date, open the pet's own form
- A pet is shown below its owners with that print, and is never counted as a brother or sister. It isn't on the family map. The paw print is drawn by `js/pets.js`

### If you already have a family tree

Send it from [the Send a tree page](https://prajay-patel.github.io/bhakta-family-tree/send.html)
instead of typing everyone in. It takes a GEDCOM file (`.ged`), which Ancestry,
MyHeritage and most family tree programs can export, or a PDF of a chart, up to
10 MB. The curator checks it before anyone is added.

### What happens to your submission

Your entry goes directly to a private Google Sheet that only the tree curator
can access. It never touches this GitHub repository. The curator periodically
runs a pipeline that deduplicates entries, builds the relationship graph, and
updates the tree viewer.

---

## View the tree

The interactive tree is at:

[https://prajay-patel.github.io/bhakta-family-tree/viewer.html](https://prajay-patel.github.io/bhakta-family-tree/viewer.html)

In the viewer you can:
- Search by name — suggestions pop up as you type; pick one to jump straight to that person
- People are shown as first name and surname, or by nickname (home name) and surname if that was chosen for them on the form. **View → Show all nicknames** uses the nickname of everyone who has one; it is off to begin with, remembered on your device, and the map follows it. Middle names aren't shown, but searching by a first name still finds the person (and by a middle name once family details are unlocked). Two people shown under the same name get a note, such as a birth year or "child of …"
- In older generations, **bhai** or **ben** is added to the first name from the person's gender ("Rambhai Bhakta"). The latest three generations of a family are shown without it, and so is anyone whose gender isn't recorded or is something else, who is shown by a nickname, or who has a Western name. Only the display changes; the recorded name doesn't. The rules are in `js/names.js`
- Pick a village (gaam) from the drop-down to see everyone from that village
- Use **Advanced** search to filter by location, first country they moved to, age, birth year, living/deceased and gender
- **Are we related?** — pick two people to see how they're connected (e.g. "first cousin once removed", with the Gujarati term such as Kaka, Masi or Bhatrijo where known), the common ancestor, and the path between them. Show just that path on the tree, or copy a link to share it. People in separate, unlinked branches show as not connected. When several people have the same name, each is listed with their parents (or spouse or children, if no parents are recorded) so that you can pick the right one
- Choose a **View** — everyone, or the father's side, mother's side or in-laws of the person you've selected on the tree. The same menu has the generations slider and Show all nicknames, and its button says which side and how many generations are showing
- **Keyboard** — Tab reaches the tree, the arrow keys move from person to person, Enter opens someone and Escape closes the panel
- See when the tree is updated each day, in small print at the bottom: your own time zone first, then Central, Eastern, Pacific and UTC. It is shown only while automatic updates are on
- Switch between English and Gujarati (ગુ / EN) on the tree, the map and the form — remembered on your device. In Gujarati, names, villages, countries and years are shown in Gujarati script, and you can search in either script
- **View → Generations** — how many generations to show above and below the selected person. ±1 is their own generation with brothers, sisters and first cousins, their parents, aunts and uncles, and all of those people's children; ±2 reaches second cousins, and so on. Their spouse's family is counted the same way. The couple who connect the top row's brothers and sisters show above it: the grandparents at ±1, the great-grandparents at ±2. It works in all three views and stays as you set it when you switch between them, counting from the same person even once their details are closed. In *Family* view it counts from the oldest couple until you select someone. *Whole tree* and *Person* show the same people. *Family* shows those of them who are in that family, with links to the others. At **All**, Person view has only the direct line (ancestors, descendants, and their brothers and sisters), so ±1 can show more people there. Searching sets it back to All
- On a computer the whole tree opens in **3D**: everyone at once as an abstract picture, a dot for each person, thin lines, a colour for each family (or each branch, while there are only a few families) and hardly any names. Drag to turn it. Type a name, pick a village or choose a dot, and it moves in on those people, names them and fades the rest; from the details that open, **Family view** and **Person view** go to that person. **2D** beside *Whole tree* switches to the flat tree, and your choice is remembered on your device. Arranging people and downloads use the flat tree. The rules are in `js/tree3d.js`
- Phones always open the whole tree in 2D, because the dots are too small to tap and turn too slowly there. **3D** is greyed out, and tapping it says to open the page on a computer
- In 2D the whole tree opens close up, at a size that's easy to read, around a couple who join two families (a different one from visit to visit). **See everyone** zooms out until the whole tree fits. As you zoom out, boxes turn into first names and then into dots; when there is only room for a few names, as on a phone, they are the oldest couple of each family and their children; choose a dot, or search for someone, to zoom in to them. Their details have buttons for **Family view** and **Person view**. The ⌖ button goes back to where the tree opened. The rules are in `js/treezoom.js`
- **Whole tree, Family or Person** (top left) — three ways to show the tree. *Family* shows one family at a time, growing out from the oldest couple with a coloured branch for each of their children. Someone who married between two families has a link to the other one, and a dotted line joins places that connect again (two marriages into the same family, or cousins who married). Branches that connect again are put side by side, and the dotted lines go around other branches where they can. **Move branches** lets you change that: drag a branch to a new place among its brothers and sisters, or drop it on one of them to swap the two (on a keyboard, Shift and an arrow key). The whole tree, once it fills several rows, and the printed charts follow the same order, and **Tools → Reset layout** undoes it. The rules are in `js/untangle.js`. **Map of families** shows how all the families connect to the one you're looking at. It opens in 2D. **3D** beside it draws the same families in space: drag to turn it, scroll or pinch to zoom, and choose a family to light up only the ones it married into, with the couples listed. That is easier to follow once there are ten or more families; Family and Person stay in 2D. The 3D map uses no extra library and is in `js/familymap3d.js`. *Person* puts one person in the middle, with their ancestors above and descendants below; choose anyone to move them there. A father is on the left and a mother beside him on the right, each in a box of their own with their own parents right above them, so it's easy to tell whose side is whose. Brothers and sisters are smaller and paler, out to the side; half-brothers and half-sisters are marked "(half)", with the parent they share. Step-brothers and step-sisters are marked "(step)", with the parent who married theirs. Among one person's children, the marks compare with the largest group who have the same two parents, which has none. In Family view step-brothers and step-sisters are beside the children, with a link if they are listed in another family. Husbands and wives share a box everywhere else. Father's side, Mother's side and In-laws work in each. Your choice is remembered on your device, and `viewer.html?view=family` or `?view=person` opens that view
- **Tools** menu: Update several people, Arrange (drag people), and Download or print
- **Arrange** — with everyone showing, drag people left or right along their generation's row (couples move together, and neighbours make room). Once the tree is wide enough to fill several rows, dragging someone beside a brother or sister changes their order instead, and their family moves with them. Your arrangement is remembered on your device only; **Reset layout** undoes it
- **Download or print** — what's on screen, the whole tree, or the selected person's branch (their parents and grandparents, children and grandchildren, and spouses). From the map of families it's the flat map, or everyone in the tree for a printed chart. A picture (PNG) can have a title, date and key, and has the same colours as the viewer unless you choose a white or transparent background. A design file (SVG) has only the names, boxes and lines, to be styled in a program such as Illustrator or Inkscape. Neither has the links and dotted lines that the *Family* and *Person* views show on screen. A download from *Family* view has everyone below the oldest couple, including those the screen lists in another family; use **Generations** to have fewer. The traditional charts follow the same rule. For paper there are also two **traditional charts**, in plain black lines:
  - *A page for each branch*: parents on top, children below, with page numbers pointing to where each branch carries on. Letter, 11 × 17, A4 or A3
  - *Poster*: everyone on one sheet, best at 24 × 18 inches or A2 and larger, from a print shop

  Both open in a new tab, where you can print them or save them as a PDF. Brothers and sisters keep the order you gave them with Arrange or Move branches
- **Tools → Update several people** — add the same detail to many people at once: a village, that they have died, the first country they moved to, where they live, or a gotra. Choose people by tapping them on the tree, by name, or everyone who matches the filters under ⚲. People who already have the detail are left out, and so are people with something else recorded, unless you tick the box to ask for a change. Each person gets their own update, which goes through the same checks as one sent from their form
- **Where the family comes from**: a person's details show what their village was part of when they were born (British India, Baroda State, Bombay State and so on) and where it is today. If no birth year is recorded, it goes by their children's. **Ancestral villages** gives the village on the father's and mother's side, for people born far from it. The rules are in `js/placehistory.js` and `js/ancestry.js`
- Click any person to see their details, and use **Add / update info** to add or correct something. Your name and email are optional there: leave both blank to send it anonymously. New details are added at the next update. If you give your name and are on the tree, most corrections are used at the next update too. The curator first checks the ones that could be about someone else, such as a different first name, gender or parent. The form opens with everything the tree already shows about them filled in, along with their parents, brothers and sisters, spouses and children, so you can see what's missing. Only what you add or change is sent. Details kept off the public tree, such as maiden names and birthplaces, are marked as possibly recorded already. For a birthday it says whether the full date is on file, without showing it. *Currently lives in* is grayed out once a death is filled in

### What the boxes mean

**Relationships connect people.** Choosing "Masi" or "Dada" on the form links the
person into the tree. If nobody has named the person in between, a dashed box such as
"Asha's mother" holds their place until someone fills it in.

**"Being checked"** means someone with a similar name is already on the tree and the
curator hasn't yet confirmed whether they are the same person.

**Previous marriages** have a dotted line with a stroke through it, and the couple's
children hang from that line. This is for couples who divorced, never married, or
where one of them married again. It doesn't say which. On the printed charts it is
the double marriage line with a stroke through it. Someone's details list "Previous
spouse", "Half-siblings", "Step-siblings", and the children of each marriage separately. **Are we
related?** says half-brother, step-mother and so on, in both languages. The
Family and Person views mark only half- and step-brothers and sisters.

**Dashed nodes** are people who have been mentioned in someone else's submission
but haven't submitted their own entry yet. Click them and use the
"Fill in details" button to add what you know.

### Large families

Each generation has its own row until one gets wider than about 14 people. After
that, families fill several rows, so the tree fits a landscape page: each set of
brothers and sisters stays together with their children underneath, and those who
don't fit start a new row, joined by a line down the side. Searches, sides of the
family and downloads work the same way.

### Shared layout (for the curator)

Everyone starts from the automatic layout plus an optional shared arrangement
in `data/layout.json`. To change it: open the viewer with **View: Everyone** and
no search, turn on **Tools → Arrange**, drag people into place, then choose
**Tools → Save as everyone's layout**. That downloads `layout.json` — commit it to
this repository as `data/layout.json`. The file holds only person ids and
positions, no names or details. Visitors' own arrangements still apply on
top of it, on their own devices.

In a tree that fills several rows, the file sets the order of brothers and
sisters. Positions saved before that are only used as a starting order. The same
menu item is there in Family view while **Move branches** is on, and saves the order
of branches for everyone.

You don't need to save it again after each sync. Rows always come from the
relationships (spouses, brothers and sisters share a row), people the file
doesn't know are fitted in beside their family, and nobody is drawn on top of
anyone else.

---

## Family map

[https://prajay-patel.github.io/bhakta-family-tree/map.html](https://prajay-patel.github.io/bhakta-family-tree/map.html)

An interactive world map of where the family comes from and where it went:
villages (gaam) of origin, where people settled, and the routes families took
from country to country, joining parents to their children, as general trends
without names or years (birthplaces too, once family details are unlocked). Filter by village, or press play to watch the
moves appear generation by generation. Countries and, zoomed in, states and
provinces are shaded by how many relatives settled there, and the Gujarat
districts of origin (Surat, Navsari, Valsad, Tapi) by how many people's
village is there. Living relatives are only counted, never named; their homes
show at town level only if at least 3 relatives share the town, otherwise by
state or region if 3 share that, otherwise by country.

Background map: [Natural Earth](https://www.naturalearthdata.com/) (public domain),
stored on this site, so no outside map service is used. Districts:
[geoBoundaries](https://www.geoboundaries.org/) (ODbL). See
[`data/geo/README.md`](data/geo/README.md).

---

## Family history

Learn about the Leuva Patidar migration from Gujarat to East Africa and beyond:

[https://prajay-patel.github.io/bhakta-family-tree/history.html](https://prajay-patel.github.io/bhakta-family-tree/history.html)

---

## What's new

The major changes are in the [changelog](CHANGELOG.md), and on the site at
[https://prajay-patel.github.io/bhakta-family-tree/whats-new.html](https://prajay-patel.github.io/bhakta-family-tree/whats-new.html).
The page reads `CHANGELOG.md`, so that file is the only one to edit. A new set of
major changes gets a new entry at the top. The last three digits are the number of
the last pull request in it.

---

## Questions or corrections

Contact the tree curator at **bhakta.family.tree@gmail.com** or use the
"Add / update info" button on any person's detail panel in the viewer.

---

## Legal & privacy

Copyright (c) 2025-2026 Prajay Patel, Ph.D. **All Rights Reserved.** This project is
not open source: you may not copy, redistribute, modify, or use it commercially
without written permission. See [LICENSE](LICENSE) for the full terms. For
licensing or partnership enquiries, please open an issue or get in touch.

Family data submitted through this form is stored privately in the curator's
Google Sheet and is not included in this repository at any point. The tree
published here has two tiers: a public file with only what's needed to
recognise people (first names, surnames and nicknames, birth/death years,
villages, relationships), and a separate file of family details (full dates,
middle and maiden names, birthplaces, town-level homes, how a marriage ended, notes) encrypted with AES-256 and unlocked with a family passphrase. The second
file is optional. When it has been published, a **🔒 Details** button appears on
the tree and map.

See the [Privacy Notice](PRIVACY.md) for full details on what is collected,
how it is stored, and your rights — including how to request access,
correction, or deletion of anything you have submitted.

*This project uses GitHub Pages, a private Google Sheet, and a local Python
pipeline. No raw family data is stored in this public repository.*
