import { render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { configureI18n } from '@/i18n';
import { fetchDashboard, type Dashboard } from '@/dashboard/dashboard';
import type * as DashboardModule from '@/dashboard/dashboard';
import {
	fetchCategoryQuestions,
	fetchNextQuestion,
	fetchOverview,
	type CompassOverview,
	type SustainabilityDimension,
} from '@/sfc/sfc';
import type * as SfcModule from '@/sfc/sfc';
import { routes } from './router';

vi.mock('react-oidc-context', () => ({ useAuth: () => ({ isAuthenticated: true, user: undefined }) }));
vi.mock('@/dashboard/dashboard', async (importOriginal) => ({
	...(await importOriginal<typeof DashboardModule>()),
	fetchDashboard: vi.fn(),
}));
vi.mock('@/sfc/sfc', async (importOriginal) => ({
	...(await importOriginal<typeof SfcModule>()),
	fetchOverview: vi.fn(),
	fetchNextQuestion: vi.fn(),
	fetchPreviousQuestion: vi.fn(),
	fetchCategoryQuestions: vi.fn(),
}));

const DIMENSIONS: SustainabilityDimension[] = ['ECOLOGICAL', 'SOCIAL', 'ECONOMIC', 'HEALTH', 'ANIMAL_WELFARE'];

const OVERVIEW: CompassOverview = {
	overallProgress: { answered: 12, total: 43, percentage: 28 },
	overallEstimatedSeconds: 860,
	categories: DIMENSIONS.map((dimension, index) => ({
		category: {
			id: `category-${index}`,
			dimension,
			name: `Category ${index}`,
			description: 'What the category is about',
			videoUrl: null,
			detailUrl: null,
		},
		progress: { answered: index, total: 8, percentage: Math.round((100 * index) / 8) },
		estimatedSeconds: 160,
	})),
	scaleLabels: {
		NOT_IMPORTANT: 'Not important',
		SLIGHTLY_IMPORTANT: 'Slightly important',
		MODERATELY_IMPORTANT: 'Moderately important',
		VERY_IMPORTANT: 'Very important',
		EXTREMELY_IMPORTANT: 'Extremely important',
	},
	attemptStatus: 'IN_PROGRESS',
	hasCompletedAttempt: false,
	eligibleToStartNewAttempt: false,
	eligibleAt: null,
};

const DASHBOARD: Dashboard = {
	xpTotal: 1440,
	xpPercentile: 70,
	xpPerProduct: 10,
	streak: 8,
	purchasedBasketCount: 8,
	monthlyProgress: [
		{ dimension: 'ENVIRONMENT', currentAverage: 0.62, previousAverage: 0.55, changePercent: 12.7 },
		{ dimension: 'ANIMAL_WELFARE', currentAverage: 0.4, previousAverage: 0.5, changePercent: -20 },
		{ dimension: 'SOCIO_ECONOMIC', currentAverage: 0.51, previousAverage: null, changePercent: null },
		{ dimension: 'HEALTH', currentAverage: null, previousAverage: 0.7, changePercent: null },
	],
	badgeSeries: (['ENVIRONMENT', 'ANIMAL_WELFARE', 'SOCIO_ECONOMIC', 'HEALTH'] as const).map((dimension) => ({
		dimension,
		productCount: 12,
		levels: ([1, 2, 3] as const).map((level) => ({
			badge: `${dimension === 'ENVIRONMENT' ? 'ENVIRONMENTAL' : dimension}_HERO_${level}` as const,
			label: `Hero ${level}`,
			requiredProducts: 10 * level,
			earned: level === 1,
		})),
	})),
};

/** The WCAG 2.2 success criteria of levels A and AA, which axe-core can check. */
const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function violationsAt(path: string, shown: string): Promise<string[]> {
	const { container } = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);
	await screen.findByText(shown);
	const { violations } = await axe.run(container, {
		runOnly: { type: 'tag', values: WCAG_AA },
		// Contrast needs the rendered colours, which jsdom does not compute; only a browser can check it.
		rules: { 'color-contrast': { enabled: false } },
	});
	return violations.map(
		(violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
	);
}

beforeAll(async () => {
	await configureI18n('en');
});

beforeEach(() => {
	vi.mocked(fetchOverview).mockResolvedValue(OVERVIEW);
	vi.mocked(fetchDashboard).mockResolvedValue(DASHBOARD);
	vi.mocked(fetchNextQuestion).mockResolvedValue({
		complete: false,
		question: { id: 'q-4', position: 4, text: '<strong>How much does it matter?</strong>', answer: null },
	});
});

describe('accessibility (WCAG 2.2 AA, as far as axe-core can tell without a browser)', () => {
	it('holds for the dashboard', async () => {
		expect(await violationsAt('/dashboard', 'This month')).toEqual([]);
	});

	it('holds for the compass', async () => {
		expect(await violationsAt('/sfc', 'Category 3')).toEqual([]);
	});

	it('holds for a question of the compass', async () => {
		expect(await violationsAt('/sfc/category-3', 'How much does it matter?')).toEqual([]);
	});

	it('holds for the review of a category', async () => {
		vi.mocked(fetchNextQuestion).mockResolvedValue({ complete: true, question: null });
		vi.mocked(fetchCategoryQuestions).mockResolvedValue(
			[1, 2, 3].map((position) => ({
				id: `q-${position}`,
				position,
				text: `Question ${position}`,
				answer: 'VERY_IMPORTANT',
			})),
		);

		expect(await violationsAt('/sfc/category-3', 'Question 2')).toEqual([]);
	});

	it('holds for a page that does not exist', async () => {
		expect(await violationsAt('/nowhere', 'Back to the dashboard')).toEqual([]);
	});
});
