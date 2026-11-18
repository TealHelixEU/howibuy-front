import type { ReactNode } from 'react';
import { useId } from 'react';

interface BlockProps {
	title: string;
	/** Sits at the other end of the title's row, on its baseline, and wraps under the title when there is no room. */
	note: string;
	/** Ends the title's row, staying on its first line when the note wraps. */
	explanation?: ReactNode;
	children: ReactNode;
}

/**
 * A block of the dashboard that opens with a heading row: This month, and the badges. The block is positioned, so that
 * its explanation opens over it.
 */
export function Block({ title, note, explanation, children }: BlockProps) {
	const titleId = useId();

	return (
		<section aria-labelledby={titleId} className="relative flex flex-col gap-3">
			<div className="flex items-baseline gap-2">
				<div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
					<h2 id={titleId} className="m-0">
						{title}
					</h2>
					<span className="text-sm opacity-70">{note}</span>
				</div>
				{explanation}
			</div>
			{children}
		</section>
	);
}
