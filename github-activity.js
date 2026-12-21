document.addEventListener('DOMContentLoaded', async () => {
    const summary = document.getElementById('github-contribution-summary');
    const months = document.getElementById('github-contribution-months');
    const calendar = document.getElementById('github-contribution-calendar');
    const updated = document.getElementById('github-contribution-updated');

    if (!summary || !months || !calendar || !updated) return;

    try {
        const year = new Date().getUTCFullYear();
        let data;
        let days;
        let totalContributions;
        let period;
        let isLiveData = false;

        try {
            const response = await fetch(`https://github-contributions-api.jogruber.de/v4/kaynekaido99-dotcom?y=${year}`, {
                cache: 'no-store'
            });
            if (!response.ok) {
                throw new Error(`Live contribution data request failed: ${response.status}`);
            }

            data = await response.json();
            if (!Array.isArray(data.contributions) || !Number.isInteger(data.total?.[year])) {
                throw new Error('Live contribution data has an invalid format.');
            }

            days = data.contributions.map((day) => ({
                date: day.date,
                contributionCount: day.count,
                level: day.level
            }));
            totalContributions = data.total[year];
            period = `in ${year}`;
            isLiveData = true;
        } catch (error) {
            console.warn('Live GitHub contribution data is unavailable; using the saved snapshot.', error);
            const response = await fetch('public/github-contributions.json', { cache: 'no-store' });
            if (!response.ok) {
                throw new Error(`Saved contribution data request failed: ${response.status}`);
            }

            data = await response.json();
            if (!Number.isInteger(data.year) || !Number.isInteger(data.totalContributions) || !Array.isArray(data.weeks)) {
                throw new Error('Saved contribution data has an invalid format.');
            }

            days = data.weeks.flatMap((week) => {
                if (!week || !Array.isArray(week.contributionDays)) {
                    throw new Error('Contribution data contains an invalid week.');
                }
                return week.contributionDays;
            });
            totalContributions = data.totalContributions;
            period = `in ${data.year}`;
        }

        const monthLabels = document.createDocumentFragment();
        const dayCells = document.createDocumentFragment();
        const monthFormatter = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
        const dateFormatter = new Intl.DateTimeFormat('en', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC'
        });
        let lastMonth = '';
        let lastMonthColumn = -1;
        let activeDays = 0;

        days.forEach((day, dayIndex) => {
            if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day.date)
                || !Number.isInteger(day.contributionCount) || day.contributionCount < 0
                || !Number.isInteger(day.level) || day.level < 0 || day.level > 4) {
                throw new Error('Contribution data contains an invalid day.');
            }

            const date = new Date(`${day.date}T00:00:00Z`);
            if (Number.isNaN(date.getTime())) {
                throw new Error('Contribution data contains an invalid date.');
            }

            const weekIndex = Math.floor(dayIndex / 7);
            const month = day.date.slice(0, 7);
            if (month !== lastMonth) {
                const label = document.createElement('span');
                label.textContent = monthFormatter.format(date);
                const labelColumn = Math.max(weekIndex + 1, lastMonthColumn + 2);
                label.style.gridColumnStart = String(labelColumn);
                monthLabels.appendChild(label);
                lastMonth = month;
                lastMonthColumn = labelColumn;
            }

            const cell = document.createElement('span');
            cell.className = 'github-contribution-day';
            cell.dataset.level = String(day.level);
            cell.title = `${day.contributionCount} contribution${day.contributionCount === 1 ? '' : 's'} on ${dateFormatter.format(date)}`;
            cell.setAttribute('aria-label', cell.title);
            dayCells.appendChild(cell);
            if (day.contributionCount > 0) activeDays += 1;
        });

        if (days.length === 0) {
            throw new Error('Contribution data contains no days.');
        }

        const weekCount = Math.ceil(days.length / 7);
        months.style.gridTemplateColumns = `repeat(${weekCount}, 9px)`;
        calendar.setAttribute(
            'aria-label',
            `${totalContributions.toLocaleString()} GitHub contributions ${period}, across ${weekCount} weeks`
        );
        months.replaceChildren(monthLabels);
        calendar.replaceChildren(dayCells);
        summary.textContent = `${totalContributions.toLocaleString()} contributions ${period} · ${activeDays} active days`;

        if (data.updatedAt) {
            const updatedAt = new Date(data.updatedAt);
            if (!Number.isNaN(updatedAt.getTime())) {
                updated.textContent = `Updated ${updatedAt.toLocaleString()}`;
            }
        } else if (isLiveData) {
            updated.textContent = 'Live public GitHub activity';
        }
    } catch (error) {
        console.error('Unable to load GitHub contribution activity.', error);
        summary.textContent = 'Contribution activity is unavailable right now. Please try again later.';
    }
});
