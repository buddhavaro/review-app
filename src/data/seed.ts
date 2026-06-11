import type { AppState, Comment, Proof, Stage, User } from '../types';
import { uid } from '../utils';
import {
  ASSET_APP_BANNER,
  ASSET_EMAIL_CAMPAIGN,
  ASSET_LOGO_CONCEPTS,
  ASSET_SUMMER_POSTER,
  ASSET_SUMMER_POSTER_V2,
  ASSET_WEB_HERO,
} from './assets';

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export function buildSeedState(): AppState {
  const now = Date.now();

  const users: User[] = [
    { id: 'u_ava', name: 'Ava Martinez', email: 'ava@studio.example', color: '#7C5CFC', title: 'Creative Director' },
    { id: 'u_ben', name: 'Ben Okafor', email: 'ben@studio.example', color: '#0EA5E9', title: 'Senior Designer' },
    { id: 'u_chloe', name: 'Chloe Kim', email: 'chloe@studio.example', color: '#F59E0B', title: 'Copywriter' },
    { id: 'u_diego', name: 'Diego Rossi', email: 'diego@studio.example', color: '#10B981', title: 'Brand Manager' },
    { id: 'u_emma', name: 'Emma Laurent', email: 'emma@studio.example', color: '#EF4444', title: 'Legal Counsel' },
  ];

  const folders = [
    { id: 'f_campaigns', name: 'Campaigns', color: '#7C5CFC' },
    { id: 'f_brand', name: 'Brand', color: '#F59E0B' },
    { id: 'f_web', name: 'Website', color: '#10B981' },
  ];

  const proofs: Proof[] = [];
  const comments: Comment[] = [];
  const activity: AppState['activity'] = [];
  const notifications: AppState['notifications'] = [];

  const log = (proofId: string, type: AppState['activity'][number]['type'], actorId: string, at: number, detail: string) =>
    activity.push({ id: uid('act'), proofId, type, actorId, at, detail });

  // ---------- Proof 1: Summer poster — v2, in review, rich comments ----------
  {
    const pId = 'p_poster';
    const v1 = {
      id: 'v_poster_1', number: 1, fileName: 'summer-festival-poster.svg',
      mediaType: 'image' as const, src: ASSET_SUMMER_POSTER,
      uploadedBy: 'u_ben', uploadedAt: now - 5 * DAY,
      stageSnapshot: {
        stages: [
          {
            id: 's_p1_creative_v1', name: 'Creative review', deadline: null,
            startedAt: now - 5 * DAY, completedAt: now - 3 * DAY,
            reviewers: [
              { userId: 'u_ava', decision: 'changes_required' as const, decidedAt: now - 3 * DAY },
              { userId: 'u_chloe', decision: 'approved_with_changes' as const, decidedAt: now - 4 * DAY },
            ],
          },
          {
            id: 's_p1_brand_v1', name: 'Brand & legal sign-off', deadline: null,
            startedAt: null, completedAt: null,
            reviewers: [
              { userId: 'u_diego', decision: null, decidedAt: null },
              { userId: 'u_emma', decision: null, decidedAt: null },
            ],
          },
        ],
      },
    };
    const v2 = {
      id: 'v_poster_2', number: 2, fileName: 'summer-festival-poster-v2.svg',
      mediaType: 'image' as const, src: ASSET_SUMMER_POSTER_V2,
      uploadedBy: 'u_ben', uploadedAt: now - 2 * DAY, stageSnapshot: null,
    };
    const stages: Stage[] = [
      {
        id: 's_p1_creative', name: 'Creative review', deadline: now + 2 * DAY,
        startedAt: now - 2 * DAY, completedAt: now - 1 * DAY,
        reviewers: [
          { userId: 'u_ava', decision: 'approved', decidedAt: now - 1 * DAY },
          { userId: 'u_chloe', decision: 'approved', decidedAt: now - 1.2 * DAY },
        ],
      },
      {
        id: 's_p1_brand', name: 'Brand & legal sign-off', deadline: now + 4 * DAY,
        startedAt: now - 1 * DAY, completedAt: null,
        reviewers: [
          { userId: 'u_diego', decision: 'approved', decidedAt: now - 5 * HOUR },
          { userId: 'u_emma', decision: null, decidedAt: null },
        ],
      },
    ];
    proofs.push({
      id: pId, name: 'Summer Festival 2026 — Poster', folderId: 'f_campaigns',
      ownerId: 'u_ben', createdAt: now - 5 * DAY,
      versions: [v1, v2], currentVersionId: v2.id, stages, archived: false,
    });

    const c1: Comment = {
      id: 'c_poster_1', proofId: pId, versionId: v1.id, parentId: null,
      authorId: 'u_ava', body: 'The headline feels cramped against the top edge — add breathing room above SUMMER.',
      createdAt: now - 4 * DAY, resolved: true,
      annotation: { tool: 'rect', points: [0.18, 0.06, 0.82, 0.16], color: '#EF4444' },
      timecode: null, mentions: [],
    };
    const c2: Comment = {
      id: 'c_poster_2', proofId: pId, versionId: v1.id, parentId: null,
      authorId: 'u_chloe', body: 'Date line should mention early-bird pricing. @Ben can we add a second line?',
      createdAt: now - 4 * DAY + 2 * HOUR, resolved: true,
      annotation: { tool: 'pin', points: [0.5, 0.89], color: '#F59E0B' },
      timecode: null, mentions: ['u_ben'],
    };
    const c2r: Comment = {
      id: 'c_poster_2r', proofId: pId, versionId: v1.id, parentId: 'c_poster_2',
      authorId: 'u_ben', body: 'Good call — added in v2 along with the venue perks line.',
      createdAt: now - 2 * DAY, resolved: false, annotation: null, timecode: null, mentions: [],
    };
    const c3: Comment = {
      id: 'c_poster_3', proofId: pId, versionId: v2.id, parentId: null,
      authorId: 'u_diego', body: 'Sun mark looks great now. Double ring is a nice touch.',
      createdAt: now - 6 * HOUR, resolved: false,
      annotation: { tool: 'pin', points: [0.5, 0.33], color: '#10B981' },
      timecode: null, mentions: [],
    };
    const c4: Comment = {
      id: 'c_poster_4', proofId: pId, versionId: v2.id, parentId: null,
      authorId: 'u_emma', body: 'Please confirm we have rights to say "free parking" — venue contract pending. @Diego',
      createdAt: now - 3 * HOUR, resolved: false,
      annotation: { tool: 'rect', points: [0.28, 0.945, 0.72, 0.975], color: '#EF4444' },
      timecode: null, mentions: ['u_diego'],
    };
    comments.push(c1, c2, c2r, c3, c4);

    log(pId, 'proof_created', 'u_ben', now - 5 * DAY, 'Summer Festival 2026 — Poster');
    log(pId, 'stage_started', 'u_ben', now - 5 * DAY, 'Creative review');
    log(pId, 'decision_made', 'u_chloe', now - 4 * DAY, 'Approved with changes');
    log(pId, 'decision_made', 'u_ava', now - 3 * DAY, 'Changes required');
    log(pId, 'stage_completed', 'u_ava', now - 3 * DAY, 'Creative review · Changes required');
    log(pId, 'version_added', 'u_ben', now - 2 * DAY, 'Version 2');
    log(pId, 'decision_made', 'u_chloe', now - 1.2 * DAY, 'Approved');
    log(pId, 'decision_made', 'u_ava', now - 1 * DAY, 'Approved');
    log(pId, 'stage_completed', 'u_ava', now - 1 * DAY, 'Creative review · Approved');
    log(pId, 'stage_started', 'u_ava', now - 1 * DAY, 'Brand & legal sign-off');
    log(pId, 'decision_made', 'u_diego', now - 5 * HOUR, 'Approved');
    log(pId, 'comment_added', 'u_emma', now - 3 * HOUR, 'Please confirm we have rights to say "free parking"…');

    notifications.push(
      {
        id: uid('n'), userId: 'u_ava', proofId: pId,
        text: 'Emma Laurent commented on "Summer Festival 2026 — Poster"',
        at: now - 3 * HOUR, read: false,
      },
      {
        id: uid('n'), userId: 'u_diego', proofId: pId,
        text: 'Emma Laurent mentioned you on "Summer Festival 2026 — Poster"',
        at: now - 3 * HOUR, read: false,
      },
      {
        id: uid('n'), userId: 'u_emma', proofId: pId,
        text: 'You were added as a reviewer on "Summer Festival 2026 — Poster" (Brand & legal sign-off)',
        at: now - 1 * DAY, read: false,
      },
    );
  }

  // ---------- Proof 2: App banner — changes required ----------
  {
    const pId = 'p_banner';
    const v1 = {
      id: 'v_banner_1', number: 1, fileName: 'finly-app-banner.svg',
      mediaType: 'image' as const, src: ASSET_APP_BANNER,
      uploadedBy: 'u_ava', uploadedAt: now - 3 * DAY, stageSnapshot: null,
    };
    const stages: Stage[] = [
      {
        id: 's_p2_review', name: 'Marketing review', deadline: now - 4 * HOUR,
        startedAt: now - 3 * DAY, completedAt: now - 8 * HOUR,
        reviewers: [
          { userId: 'u_chloe', decision: 'changes_required', decidedAt: now - 8 * HOUR },
          { userId: 'u_diego', decision: 'approved', decidedAt: now - 20 * HOUR },
        ],
      },
    ];
    proofs.push({
      id: pId, name: 'Finly App — Launch Banner', folderId: 'f_campaigns',
      ownerId: 'u_ava', createdAt: now - 3 * DAY,
      versions: [v1], currentVersionId: v1.id, stages, archived: false,
    });
    comments.push(
      {
        id: 'c_banner_1', proofId: pId, versionId: v1.id, parentId: null,
        authorId: 'u_chloe', body: '"Track money. Grow savings." reads flat — let\'s try "Money in. Stress out." per the brief.',
        createdAt: now - 9 * HOUR, resolved: false,
        annotation: { tool: 'rect', points: [0.06, 0.26, 0.55, 0.5], color: '#F59E0B' },
        timecode: null, mentions: [],
      },
      {
        id: 'c_banner_2', proofId: pId, versionId: v1.id, parentId: null,
        authorId: 'u_chloe', body: 'CTA should say "Get the app" — store badges come from the app team.',
        createdAt: now - 8.5 * HOUR, resolved: false,
        annotation: { tool: 'arrow', points: [0.32, 0.82, 0.17, 0.71], color: '#EF4444' },
        timecode: null, mentions: [],
      },
    );
    log(pId, 'proof_created', 'u_ava', now - 3 * DAY, 'Finly App — Launch Banner');
    log(pId, 'stage_started', 'u_ava', now - 3 * DAY, 'Marketing review');
    log(pId, 'decision_made', 'u_diego', now - 20 * HOUR, 'Approved');
    log(pId, 'comment_added', 'u_chloe', now - 9 * HOUR, '"Track money. Grow savings." reads flat…');
    log(pId, 'decision_made', 'u_chloe', now - 8 * HOUR, 'Changes required');
    log(pId, 'stage_completed', 'u_chloe', now - 8 * HOUR, 'Marketing review · Changes required');
    notifications.push({
      id: uid('n'), userId: 'u_ava', proofId: pId,
      text: 'Review finished on "Finly App — Launch Banner": Changes required',
      at: now - 8 * HOUR, read: false,
    });
  }

  // ---------- Proof 3: Logo concepts — fully approved ----------
  {
    const pId = 'p_logo';
    const v1 = {
      id: 'v_logo_1', number: 1, fileName: 'northwind-logo-concepts.svg',
      mediaType: 'image' as const, src: ASSET_LOGO_CONCEPTS,
      uploadedBy: 'u_ben', uploadedAt: now - 10 * DAY, stageSnapshot: null,
    };
    const stages: Stage[] = [
      {
        id: 's_p3_internal', name: 'Internal review', deadline: null,
        startedAt: now - 10 * DAY, completedAt: now - 8 * DAY,
        reviewers: [
          { userId: 'u_ava', decision: 'approved', decidedAt: now - 8 * DAY },
        ],
      },
      {
        id: 's_p3_client', name: 'Client approval', deadline: null,
        startedAt: now - 8 * DAY, completedAt: now - 6 * DAY,
        reviewers: [
          { userId: 'u_diego', decision: 'approved', decidedAt: now - 6 * DAY },
          { userId: 'u_emma', decision: 'not_relevant', decidedAt: now - 7 * DAY },
        ],
      },
    ];
    proofs.push({
      id: pId, name: 'Northwind Coffee — Logo Concepts', folderId: 'f_brand',
      ownerId: 'u_ben', createdAt: now - 10 * DAY,
      versions: [v1], currentVersionId: v1.id, stages, archived: false,
    });
    comments.push({
      id: 'c_logo_1', proofId: pId, versionId: v1.id, parentId: null,
      authorId: 'u_diego', body: 'Concept B is the one. The peak mark works at small sizes too.',
      createdAt: now - 6.5 * DAY, resolved: false,
      annotation: { tool: 'rect', points: [0.41, 0.19, 0.62, 0.52], color: '#10B981' },
      timecode: null, mentions: [],
    });
    log(pId, 'proof_created', 'u_ben', now - 10 * DAY, 'Northwind Coffee — Logo Concepts');
    log(pId, 'stage_completed', 'u_ava', now - 8 * DAY, 'Internal review · Approved');
    log(pId, 'stage_started', 'u_ava', now - 8 * DAY, 'Client approval');
    log(pId, 'decision_made', 'u_diego', now - 6 * DAY, 'Approved');
    log(pId, 'stage_completed', 'u_diego', now - 6 * DAY, 'Client approval · Approved');
  }

  // ---------- Proof 4: Web hero — draft-ish, stage 1 just started ----------
  {
    const pId = 'p_hero';
    const v1 = {
      id: 'v_hero_1', number: 1, fileName: 'verdant-homepage-hero.svg',
      mediaType: 'image' as const, src: ASSET_WEB_HERO,
      uploadedBy: 'u_ava', uploadedAt: now - 4 * HOUR, stageSnapshot: null,
    };
    const stages: Stage[] = [
      {
        id: 's_p4_design', name: 'Design review', deadline: now + 1 * DAY,
        startedAt: now - 4 * HOUR, completedAt: null,
        reviewers: [
          { userId: 'u_ben', decision: null, decidedAt: null },
          { userId: 'u_chloe', decision: null, decidedAt: null },
        ],
      },
      {
        id: 's_p4_final', name: 'Final sign-off', deadline: now + 3 * DAY,
        startedAt: null, completedAt: null,
        reviewers: [{ userId: 'u_ava', decision: null, decidedAt: null }],
      },
    ];
    proofs.push({
      id: pId, name: 'Verdant — Homepage Hero', folderId: 'f_web',
      ownerId: 'u_ava', createdAt: now - 4 * HOUR,
      versions: [v1], currentVersionId: v1.id, stages, archived: false,
    });
    log(pId, 'proof_created', 'u_ava', now - 4 * HOUR, 'Verdant — Homepage Hero');
    log(pId, 'stage_started', 'u_ava', now - 4 * HOUR, 'Design review');
    notifications.push(
      {
        id: uid('n'), userId: 'u_ben', proofId: pId,
        text: 'You were added as a reviewer on "Verdant — Homepage Hero" (Design review)',
        at: now - 4 * HOUR, read: false,
      },
      {
        id: uid('n'), userId: 'u_chloe', proofId: pId,
        text: 'You were added as a reviewer on "Verdant — Homepage Hero" (Design review)',
        at: now - 4 * HOUR, read: true,
      },
    );
  }

  // ---------- Proof 5: Email campaign — in review, no decisions yet ----------
  {
    const pId = 'p_email';
    const v1 = {
      id: 'v_email_1', number: 1, fileName: 'winter-menu-email.svg',
      mediaType: 'image' as const, src: ASSET_EMAIL_CAMPAIGN,
      uploadedBy: 'u_chloe', uploadedAt: now - 1 * DAY, stageSnapshot: null,
    };
    const stages: Stage[] = [
      {
        id: 's_p5_review', name: 'Content & brand review', deadline: now + 2 * DAY,
        startedAt: now - 1 * DAY, completedAt: null,
        reviewers: [
          { userId: 'u_ava', decision: 'approved', decidedAt: now - 10 * HOUR },
          { userId: 'u_diego', decision: null, decidedAt: null },
          { userId: 'u_emma', decision: null, decidedAt: null },
        ],
      },
    ];
    proofs.push({
      id: pId, name: 'Northwind — Winter Menu Email', folderId: 'f_brand',
      ownerId: 'u_chloe', createdAt: now - 1 * DAY,
      versions: [v1], currentVersionId: v1.id, stages, archived: false,
    });
    comments.push({
      id: 'c_email_1', proofId: pId, versionId: v1.id, parentId: null,
      authorId: 'u_ava', body: 'Lovely. Can the steam lines animate in the final HTML build?',
      createdAt: now - 10 * HOUR, resolved: false,
      annotation: { tool: 'freehand', points: [0.40, 0.21, 0.43, 0.19, 0.47, 0.21, 0.51, 0.19, 0.55, 0.21, 0.59, 0.19], color: '#7C5CFC' },
      timecode: null, mentions: [],
    });
    log(pId, 'proof_created', 'u_chloe', now - 1 * DAY, 'Northwind — Winter Menu Email');
    log(pId, 'stage_started', 'u_chloe', now - 1 * DAY, 'Content & brand review');
    log(pId, 'decision_made', 'u_ava', now - 10 * HOUR, 'Approved');
  }

  return {
    users,
    currentUserId: 'u_ava',
    folders,
    proofs,
    comments,
    activity,
    notifications,
  };
}
