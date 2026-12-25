ONE AT A TIME
=============
A to-do list that shows one task at a time.

HOW TO RUN
  Double-click index.html. No install or server needed.
  Edit a file, save it, then refresh the browser.

FILES
  index.html  The structure: what is on the page.
  style.css   The looks: colors (see :root at the top), spacing, fonts.
  script.js   The behavior: state, render(), saving, editing.
  board.html, board.css, board.js  The pegboard page.

WHERE TO START TINKERING
  - Change the palette: the variables in :root at the top of style.css.
  - Change the sort order: the sorted() function in script.js.
  - Change urgency names or colors: LABELS and COLORS at the top of script.js.
  - Reset your saved tasks: open DevTools (F12) > Console and run
      localStorage.removeItem("one-at-a-time:v1")

NOTE
  Tasks are saved in the browser (localStorage), per browser and per file location.
