import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { upcoming } from '@/test/fakeApi';
import { renderApp } from '@/test/renderApp';

const at = (id, scheduledAt, category = 'frontend') => ({ ...upcoming, id, category, scheduledAt, canStart: false });

describe('dashboard upcoming sessions', () => {
  it('highlights the soonest session and lists every other upcoming one, soonest first', async () => {
    renderApp('/', {
      handlers: {
        // deliberately out of order: the dashboard sorts them
        'GET /interviews': () => ({
          interviews: [at('late', '2099-03-01T05:30:00.000Z', 'backend'), at('soon', '2099-01-01T05:30:00.000Z'), at('mid', '2099-02-01T05:30:00.000Z', 'backend')],
        }),
      },
    });

    const next = await screen.findByRole('region', { name: 'Next session' });
    expect(within(next).getByText('Frontend engineering')).toBeInTheDocument();

    const later = await screen.findByRole('region', { name: /Also coming up/ });
    expect(within(later).getByText('(2)')).toBeInTheDocument();
    const rows = within(later).getAllByRole('link').filter((link) => link.getAttribute('href').startsWith('/interviews/'));
    expect(rows.map((link) => link.getAttribute('href'))).toEqual(['/interviews/mid', '/interviews/late']);
  });

  it('shows no extra list when there is only one upcoming session', async () => {
    renderApp('/');
    expect(await screen.findByRole('region', { name: 'Next session' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Also coming up/ })).not.toBeInTheDocument();
  });
});

describe('logo', () => {
  it('takes a signed-in user back to the dashboard from any page', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/resumes');
    // two logo links exist: the sidebar's and the mobile top bar's (CSS shows one depending on screen width)
    const logos = await screen.findAllByRole('link', { name: 'Mockroom: go to dashboard' });
    expect(logos).toHaveLength(2);
    await user.click(logos[0]);
    expect(await screen.findByRole('heading', { name: /Hello, Asha/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});
