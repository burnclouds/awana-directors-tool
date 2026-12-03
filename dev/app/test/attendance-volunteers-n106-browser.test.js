// N106: Class room attendance sheets give assigned volunteers only the Attendance boxes.
const { open } = require('./lib/app-page'), assert = require('assert');
(async () => {
  const t = await open(), page = t.page;
  await t.report('attendance', `(() => {
    const M = Model;
    const puggles = App.master.people.filter(p => M.isActive(p) && M.isClubber(p) && M.room(p) === 'Puggles');
    for (let i = puggles.length; i < 20; i++) {
      App.master.people.push({
        ...puggles[0], [M.X.ID]: 'TEST-extra-' + i, ['ov:' + M.C.FIRST]: 'TEST extra ' + i
      });
    }
  })()`);

  await t.test('assigned volunteers have clear Attendance boxes and grey boxes for other columns', async () => {
    const result = await page.evaluate(() => {
      const active = App.master.people.filter(Model.isActive);
      const roomsWithChildren = new Set(active.filter(Model.isClubber).map(Model.room));
      const sheets = [...document.querySelectorAll('#report .sheet')].map(sheet => ({
        title: sheet.querySelector('h2').textContent,
        rows: [...sheet.querySelectorAll('tbody tr')],
        team: sheet.querySelector('thead th.teamcol'),
        dates: [...sheet.querySelectorAll('thead th.date')],
        marks: [...sheet.querySelectorAll('thead th.mark')]
      }));
      const errors = [];
      let puggles = 0, multi = 0, team = 0, pageTwo = 0;
      for (const person of active) {
        const room = Model.room(person), name = Model.fullName(person), adult = Model.isVolunteer(person);
        const roomPages = sheets.filter(sheet => sheet.title.startsWith(room + ' — '));
        const matches = roomPages.flatMap(sheet => sheet.rows
          .filter(row => row.cells[1].textContent === name).map(row => ({ sheet, row })));
        if (roomsWithChildren.has(room) && matches.length !== 1) {
          errors.push(room + ': expected one row for ' + name + ', found ' + matches.length);
        }
        for (const { sheet, row } of matches) {
          const where = sheet.title + ', row ' + row.cells[0].textContent;
          const check = (column, grey, purpose) => {
            const cell = row.cells[column - 1];
            if (!cell || cell.classList.contains('grey') !== grey) {
              errors.push(where + ', column ' + column + ': expected ' + (grey ? 'grey ' : 'clear ') + purpose);
            }
          };
          if (!adult) {
            [...row.cells].forEach((cell, i) => check(i + 1, false, 'child cell'));
            continue;
          }
          if (room === 'Puggles' && sheet.marks.length === 0) {
            puggles++;
            if (sheet.title.includes('page 2 of') && +row.cells[0].textContent > 20) pageTwo++;
          }
          if (sheet.marks.length) multi++;
          if (sheet.team) {
            team++;
            check(3, true, 'Color Team');
          }
          if (!sheet.dates.length) errors.push(where + ': missing date headings');
          let column = sheet.team ? 4 : 3, markIndex = 0;
          for (const date of sheet.dates) {
            let attendance = 0;
            for (let i = 0; i < date.colSpan; i++, column++) {
              const mark = sheet.marks.length ? sheet.marks[markIndex++]?.textContent : 'Attendance';
              if (mark === 'Attendance') attendance++;
              check(column, mark !== 'Attendance', mark || 'write-in');
            }
            if (attendance !== 1) errors.push(where + ', column ' + (column - date.colSpan) +
              ': expected one Attendance box for ' + date.textContent);
          }
          if (row.cells.length !== column - 1) errors.push(where + ', column ' + column + ': unexpected cell count');
        }
      }
      return { errors, puggles, multi, team, pageTwo };
    });
    assert.deepStrictEqual(result.errors, []);
    assert(result.puggles > 0 && result.multi > 0 && result.team > 0, 'TEST volunteers cover single-mark, multi-mark and team columns');
    assert(result.pageTwo > 0, 'a Puggles volunteer follows the first 20 child rows onto page two');
  });

  await t.test('the grey fill prints exactly and the adjacent Attendance box stays clear', async () => {
    await t.printed(async () => {
      const cells = await page.evaluate(() => {
        const grey = document.querySelector('#report table.att tbody td:not(.grey) + td.grey:not(.teamcol)');
        if (!grey) return null;
        const clear = grey.previousElementSibling;
        return {
          where: grey.closest('.sheet').querySelector('h2').textContent +
            ', row ' + grey.parentElement.cells[0].textContent + ', columns ' + (clear.cellIndex + 1) + '–' + (grey.cellIndex + 1),
          grey: getComputedStyle(grey).backgroundColor,
          adjust: getComputedStyle(grey).printColorAdjust,
          clear: getComputedStyle(clear).backgroundColor
        };
      });
      assert(cells, 'a grey volunteer mark box follows a clear Attendance box');
      assert.deepStrictEqual([cells.grey, cells.adjust, cells.clear],
        ['rgb(217, 217, 217)', 'exact', 'rgba(0, 0, 0, 0)'], cells.where);
    });
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
