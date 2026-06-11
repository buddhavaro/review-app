// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#/';
  // jsdom doesn't implement these
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function go(hash: string) {
  fireEvent(window, new HashChangeEvent('hashchange', { newURL: hash }));
  window.location.hash = hash;
  fireEvent(window, new HashChangeEvent('hashchange'));
}

describe('dashboard', () => {
  it('renders seeded proofs with statuses', async () => {
    render(<App />);
    expect(await screen.findByText('Summer Festival 2026 — Poster')).toBeTruthy();
    expect(screen.getByText('Finly App — Launch Banner')).toBeTruthy();
    expect(screen.getByText('Northwind Coffee — Logo Concepts')).toBeTruthy();
    expect(screen.getAllByText('In review').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Changes required').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Approved').length).toBeGreaterThan(0);
  });

  it('filters by tab and search', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Summer Festival 2026 — Poster');

    await user.click(screen.getByRole('button', { name: /Changes required/ }));
    expect(screen.getByText('Finly App — Launch Banner')).toBeTruthy();
    expect(screen.queryByText('Northwind Coffee — Logo Concepts')).toBeNull();

    await user.click(screen.getByRole('button', { name: /All proofs/ }));
    await user.type(screen.getByPlaceholderText(/Search proofs/), 'logo');
    expect(screen.getByText('Northwind Coffee — Logo Concepts')).toBeTruthy();
    expect(screen.queryByText('Finly App — Launch Banner')).toBeNull();
  });

  it('archives and restores a proof', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Northwind Coffee — Logo Concepts');

    const row = screen.getByText('Northwind Coffee — Logo Concepts').closest('.proof-row')!;
    await user.click(within(row as HTMLElement).getByTitle('Archive proof'));
    expect(screen.queryByText('Northwind Coffee — Logo Concepts')).toBeNull();

    go('#/archive');
    expect(await screen.findByText('Northwind Coffee — Logo Concepts')).toBeTruthy();
    const archivedRow = screen
      .getByText('Northwind Coffee — Logo Concepts')
      .closest('.proof-row')!;
    await user.click(within(archivedRow as HTMLElement).getByTitle('Restore proof'));
    expect(screen.queryByText('Northwind Coffee — Logo Concepts')).toBeNull();
  });
});

describe('navigation & viewer', () => {
  it('opens a proof from the dashboard and shows comments, workflow and activity', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByText('Summer Festival 2026 — Poster'));

    // viewer header
    expect(await screen.findByRole('heading', { name: 'Summer Festival 2026 — Poster' })).toBeTruthy();
    expect(screen.getByText(/Brand & legal sign-off/)).toBeTruthy();

    // comments (v2 of the poster has two top-level threads)
    expect(screen.getByText(/Sun mark looks great now/)).toBeTruthy();
    expect(screen.getByText(/free parking/)).toBeTruthy();

    // workflow tab shows stages and reviewer decisions
    await user.click(screen.getByRole('button', { name: /Workflow/ }));
    expect(screen.getByText('Creative review')).toBeTruthy();
    expect(screen.getAllByText('Approved').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Pending')).toBeTruthy(); // Emma hasn't decided

    // activity tab
    await user.click(screen.getByRole('button', { name: /Activity/ }));
    expect(screen.getAllByText(/stage completed:|started stage|decided/).length).toBeGreaterThan(0);
  });

  it('switches versions and locks annotation on old versions', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_poster';
    render(<App />);
    await screen.findByRole('heading', { name: 'Summer Festival 2026 — Poster' });

    await user.click(screen.getByRole('button', { name: /^v2/ }));
    await user.click(screen.getByText('Version 1'));

    expect(await screen.findByText(/Viewing version 1 \(read-only\)/)).toBeTruthy();
    expect(screen.queryByText(/Sun mark looks great now/)).toBeNull(); // v2 comment hidden
    // v1's threads were resolved during the round — they sit behind the toggle
    await user.click(screen.getByRole('button', { name: /Show 2 resolved/ }));
    expect(screen.getByText(/headline feels cramped/)).toBeTruthy(); // v1 comment
    expect(screen.getByTitle(/Pin comment/).hasAttribute('disabled')).toBe(true);

    // workflow tab shows the v1 snapshot (changes required)
    await user.click(screen.getByRole('button', { name: /Workflow/ }));
    expect(screen.getByText(/review results for version 1/)).toBeTruthy();
    expect(screen.getAllByText('Changes required').length).toBeGreaterThan(0);
  });

  it('shows not-found for a bad proof id', async () => {
    window.location.hash = '#/proof/nope';
    render(<App />);
    expect(await screen.findByText('Proof not found')).toBeTruthy();
  });
});

describe('decisions & workflow progression', () => {
  it('Emma approves the poster and the proof becomes Approved', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_poster';
    render(<App />);
    await screen.findByRole('heading', { name: 'Summer Festival 2026 — Poster' });

    // switch acting user to Emma (the pending reviewer on stage 2)
    await user.click(screen.getByRole('button', { name: /Ava Martinez/ }));
    await user.click(screen.getByRole('button', { name: /Emma Laurent/ }));

    await user.click(await screen.findByRole('button', { name: /Make decision/ }));
    await user.click(screen.getByRole('button', { name: /good to go as-is/ }));
    await user.click(screen.getByRole('button', { name: /Submit decision/ }));

    await waitFor(() => {
      expect(screen.getByText('Decision submitted: Approved')).toBeTruthy();
    });
    // header status flips to Approved and the stage label disappears
    const header = document.querySelector('.viewer-subtitle')!;
    expect(within(header as HTMLElement).getByText('Approved')).toBeTruthy();
  });

  it('changes required pauses the workflow', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_hero'; // Design review: Ben + Chloe
    render(<App />);
    await screen.findByRole('heading', { name: 'Verdant — Homepage Hero' });

    // act as Ben
    await user.click(screen.getByRole('button', { name: /Ava Martinez/ }));
    await user.click(screen.getByRole('button', { name: /Ben Okafor/ }));
    await user.click(await screen.findByRole('button', { name: /Make decision/ }));
    await user.click(screen.getByRole('button', { name: /Changes required/ }));
    await user.click(screen.getByRole('button', { name: /Submit decision/ }));

    // act as Chloe
    await user.click(screen.getByRole('button', { name: /Ben Okafor/ }));
    await user.click(screen.getByRole('button', { name: /Chloe Kim/ }));
    await user.click(await screen.findByRole('button', { name: /Make decision/ }));
    await user.click(screen.getByRole('button', { name: /good to go as-is/ }));
    await user.click(screen.getByRole('button', { name: /Submit decision/ }));

    // proof is now blocked: stage 2 must not start
    const header = document.querySelector('.viewer-subtitle')!;
    await waitFor(() => {
      expect(within(header as HTMLElement).getByText('Changes required')).toBeTruthy();
    });
    await user.click(screen.getByRole('button', { name: /Workflow/ }));
    expect(screen.getByText(/upload a new version to restart/i)).toBeTruthy();
    expect(screen.getByText('Not started')).toBeTruthy(); // Final sign-off pending
  });

  it('non-reviewers see an observer note instead of a decision button', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_hero';
    render(<App />);
    await screen.findByRole('heading', { name: 'Verdant — Homepage Hero' });
    // Diego is not on the Design review stage
    await user.click(screen.getByRole('button', { name: /Ava Martinez/ }));
    await user.click(screen.getByRole('button', { name: /Diego Rossi/ }));
    expect(await screen.findByText(/not a reviewer on this stage/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Make decision/ })).toBeNull();
  });
});

describe('comments', () => {
  it('adds a general comment with an @mention and notifies the mentioned user', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_hero';
    render(<App />);
    await screen.findByRole('heading', { name: 'Verdant — Homepage Hero' });

    const box = screen.getByPlaceholderText(/Add a general comment/);
    await user.type(box, 'Looks sharp @Ben');
    await user.click(screen.getByRole('button', { name: 'Comment' }));

    expect(await screen.findByText(/Looks sharp/)).toBeTruthy();
    expect(screen.getByText('@Ben')).toBeTruthy(); // highlighted mention

    // Ben got a mention notification
    await user.click(screen.getByRole('button', { name: /Ava Martinez/ }));
    await user.click(screen.getByRole('button', { name: /Ben Okafor/ }));
    await user.click(screen.getByLabelText('Notifications'));
    expect(await screen.findByText(/mentioned you on "Verdant — Homepage Hero"/)).toBeTruthy();
  });

  it('replies to and resolves a thread', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/proof/p_banner';
    render(<App />);
    await screen.findByRole('heading', { name: 'Finly App — Launch Banner' });

    const card = screen.getByText(/reads flat/).closest('.thread-card')! as HTMLElement;
    await user.click(within(card).getByRole('button', { name: /Reply/ }));
    await user.type(within(card).getByPlaceholderText('Reply…'), 'Agreed, will rework.');
    await user.click(within(card).getByRole('button', { name: 'Comment' }));
    expect(await screen.findByText('Agreed, will rework.')).toBeTruthy();

    await user.click(within(card).getByTitle('Resolve'));
    // resolved threads collapse behind the toggle
    expect(screen.queryByText(/reads flat/)).toBeNull();
    await user.click(screen.getByRole('button', { name: /Show 1 resolved/ }));
    expect(screen.getByText(/reads flat/)).toBeTruthy();
  });
});

describe('new proof wizard', () => {
  it('creates a proof with a two-stage workflow', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Summer Festival 2026 — Poster');

    await user.click(screen.getByRole('button', { name: /New proof/ }));

    // step 1: file + name
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'banner.svg', {
      type: 'image/svg+xml',
    });
    const input = document.querySelector('input[type=file]') as HTMLInputElement;
    await user.upload(input, file);
    expect(await screen.findByText('banner.svg')).toBeTruthy();
    await user.type(screen.getByPlaceholderText(/Spring campaign/), 'Holiday Sale Banner');
    await user.click(screen.getByRole('button', { name: /Next: workflow/ }));

    // step 2: reviewers required before submit enables
    const createBtn = screen.getByRole('button', { name: /Create proof & start review/ });
    expect(createBtn.hasAttribute('disabled')).toBe(true);
    await user.click(screen.getByRole('button', { name: /Ben/ }));
    await user.click(screen.getByRole('button', { name: /Chloe/ }));
    expect(createBtn.hasAttribute('disabled')).toBe(false);
    await user.click(createBtn);

    // lands in the viewer for the new proof, stage 1 in review
    expect(await screen.findByRole('heading', { name: 'Holiday Sale Banner' })).toBeTruthy();
    const header = document.querySelector('.viewer-subtitle')!;
    expect(within(header as HTMLElement).getByText('In review')).toBeTruthy();
  });
});

describe('notifications & people', () => {
  it('marks all notifications read', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('Summer Festival 2026 — Poster');

    await user.click(screen.getByLabelText('Notifications'));
    await user.click(await screen.findByRole('button', { name: 'Mark all read' }));
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
  });

  it('adds a team member with email validation', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/people';
    render(<App />);
    await screen.findAllByText('Ava Martinez');

    await user.click(screen.getByRole('button', { name: /Add person/ }));
    const dialog = document.querySelector('.modal')! as HTMLElement;
    await user.type(screen.getByPlaceholderText(/Jordan Lee/), 'Maya Patel');
    await user.type(screen.getByPlaceholderText(/jordan@studio/), 'not-an-email');
    expect(await screen.findByText(/valid email/)).toBeTruthy();

    await user.clear(screen.getByPlaceholderText(/jordan@studio/));
    await user.type(screen.getByPlaceholderText(/jordan@studio/), 'maya@studio.example');
    await user.click(within(dialog).getByRole('button', { name: 'Add person' }));
    expect(await screen.findByText('Maya Patel')).toBeTruthy();
  });
});

describe('persistence', () => {
  it('keeps changes across reloads via localStorage', async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await screen.findByText('Summer Festival 2026 — Poster');
    const row = screen.getByText('Northwind Coffee — Logo Concepts').closest('.proof-row')!;
    await user.click(within(row as HTMLElement).getByTitle('Archive proof'));
    first.unmount();

    render(<App />);
    await screen.findByText('Summer Festival 2026 — Poster');
    expect(screen.queryByText('Northwind Coffee — Logo Concepts')).toBeNull();
  });
});
