import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import type { DraftData, OptimizedData, ProgramData } from '@/domain/organizer';
import { closers, programDay, type ProgramSet } from '@/domain/program';
import { I18n } from '../core/i18n';
import { organizerTexts } from '../core/organizer-texts';
import { type NavEvent, OrganizerNav } from '../ui/organizer-nav';

interface Day {
  day: string;
  stages: { stage: string; sets: ProgramSet[] }[];
}

function byDay(sets: readonly ProgramSet[]): Day[] {
  const days = new Map<string, Map<string, ProgramSet[]>>();
  for (const set of [...sets].sort((a, b) => a.start.localeCompare(b.start))) {
    const stages = days.get(programDay(set)) ?? new Map<string, ProgramSet[]>();
    days.set(programDay(set), stages.set(set.stage, [...(stages.get(set.stage) ?? []), set]));
  }
  return [...days].map(([day, stages]) => ({
    day,
    stages: [...stages].sort(([a], [b]) => a.localeCompare(b)).map(([stage, list]) => ({ stage, sets: list })),
  }));
}

/** Arată alegerile grele din program și propune unul cu mai puține. */
@Component({
  selector: 'app-organizer-program-page',
  imports: [NgTemplateOutlet, OrganizerNav],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './organizer.css',
  template: `
    @let t = texts().program;
    @let p = program();
    @let r = result();
    <app-organizer-nav [event]="navEvent()" />
    <header class="hero">
      <div>
        <p class="kicker">{{ t.title }}</p>
        <h1 class="title">{{ p.title }}</h1>
        <p class="muted">{{ t.lead }}</p>
        @if (p.real) { <p class="notice small">{{ texts().real }}</p> }
      </div>
    </header>

    <ul class="kpis sched-kpis">
      <li class="kpi" [class.warn]="(r ?? p).score > 0" [class.good]="(r ?? p).score === 0">
        <strong>@if (r && r.score !== p.score) { <s>{{ p.score }}</s> → }{{ (r ?? p).score }}</strong><span>{{ t.score }}</span>
        <span class="small">{{ t.scoreNote }}</span>
      </li>
      <li class="kpi" [class.warn]="(r ?? p).clashes.length > 0" [class.good]="!(r ?? p).clashes.length">
        <strong>{{ (r ?? p).clashes.length }}</strong><span>{{ t.kClashes }}</span>
      </li>
      <li class="kpi" [class.good]="moves().length > 0">
        <strong>{{ r ? moves().length : p.sets.length }}</strong><span>{{ r ? t.kMoved : t.kSets }}</span>
      </li>
    </ul>

    <div class="sched-cols">
      <section class="card sched-hard">
        <h2>{{ t.clashes }}</h2>
        @if ((r ?? p).clashes.length) {
          <ul>
            @for (clash of (r ?? p).clashes; track clash.a + clash.b) {
              <li><strong>{{ nameOf(clash.a) }} × {{ nameOf(clash.b) }}</strong>&ngsp;<span class="muted small">{{ t.clash(clash.minutes, clash.common) }}</span></li>
            }
          </ul>
        } @else { <p>{{ p.sets.length > 1 ? t.none : t.tooFew }}</p> }
      </section>
      <section class="card sched-moves" aria-live="polite">
        <h2>{{ t.moves }}</h2>
        @if (r) {
          @if (r.aiError) { <p class="notice small">{{ t.noAi(texts().ai[r.aiError]) }}</p> }
          <ul>
            @for (move of moves(); track move.id) {
              <li><strong>{{ move.name }}</strong>: {{ move.from }} → {{ move.to }}</li>
            } @empty { <li class="none">{{ t.noMoves }}</li> }
          </ul>
          <p class="small">{{ t.source[r.source] }}</p>
          @if (r.explanation) {
            <div class="explained"><h3>{{ t.explained }}</h3><p>{{ r.explanation }}</p><p class="muted small">{{ texts().aiNote }}</p></div>
          }
        } @else if (begun()) {
          <p class="muted">{{ t.begun }}</p>
        } @else if (p.score > 0) {
          <p class="muted">{{ t.movesHint }} {{ t.fixed }} @if (p.started.length) { {{ t.started }} }</p>
        } @else { <p class="muted">{{ t.noMoves }}</p> }
        <div class="actions">
          @if (p.score > 0 && p.sets.length > 1 && !begun()) {
            <button class="button primary" type="button" [disabled]="busy()" (click)="run()">{{ busy() ? t.working : t.run }}</button>
          }
          @if (r && r.source !== 'same' && p.draft) {
            <button class="button" type="button" [disabled]="busy()" (click)="save(r.sets)">{{ t.save }}</button>
          }
        </div>
        @if (r && r.source !== 'same' && !p.draft) { <p class="muted small">{{ t.simulated }}</p> }
        <p class="status" role="status">{{ message() }}</p>
      </section>
    </div>

    @if (r && r.source !== 'same') {
      <section class="card">
        <h2>{{ t.result }}</h2>
        <ng-container [ngTemplateOutlet]="table" [ngTemplateOutletContext]="{ days: proposed(), pick: false }" />
      </section>
    }
    <section class="card">
      <h2>{{ t.current }}</h2>
      <ng-container [ngTemplateOutlet]="table" [ngTemplateOutletContext]="{ days: current(), pick: p.score > 0 && !begun() }" />
    </section>

    <ng-template #table let-days="days" let-pick="pick">
      @for (day of days; track day.day) {
        <h3>{{ i18n.day(day.day) }}</h3>
        <div class="sched-stages" [style.--stages]="day.stages.length">
          @for (stage of day.stages; track stage.stage) {
            <div>
              <h4>{{ stage.stage }}</h4>
              <ol>
                @for (set of stage.sets; track set.id) {
                  @let was = pick ? null : movedFrom(set);
                  <li [attr.data-moved]="was ? '' : null">
                    @if (pick) {
                      <input type="checkbox" [checked]="fixed().has(set.id)" [disabled]="busy() || p.started.includes(set.id)" [attr.aria-label]="t.fix(nameOf(set.id))" (change)="toggle(set.id)" />
                    }
                    <span>
                      <time>{{ set.start.slice(11) }}–{{ set.end.slice(11) }}</time>
                      <strong>{{ nameOf(set.id) }}</strong>
                      @if (was) { <small><b>{{ t.moved }}</b> {{ t.before(was.start.slice(11), was.stage) }}</small> }
                    </span>
                  </li>
                }
              </ol>
            </div>
          }
        </div>
      }
    </ng-template>
  `,
  styles: `
    h3 { margin-block: 14px 8px; font-size: var(--text-md); }
    h4 { margin-bottom: 8px; color: var(--color-text-muted); font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
    .sched-kpis { grid-template-columns: repeat(3, 1fr); }
    .kpi s { color: var(--color-text-muted); font-size: 0.7em; }
    .sched-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); align-items: start; gap: 18px; }
    .sched-hard { background: rgb(255 181 71 / 0.07); border-color: rgb(255 181 71 / 0.25); }
    .sched-hard ul, .sched-moves ul { display: grid; gap: 10px; }
    .sched-moves { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .sched-moves h2 { margin: 0; }
    .sched-moves ul li { color: var(--color-go); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .sched-moves ul .none { color: var(--color-text-muted); }
    .explained { display: grid; gap: 4px; padding: 14px; background: var(--color-surface-raised); border-radius: 14px; }
    .explained h3 { margin: 0; font-size: var(--text-sm); }
    .sched-stages { display: grid; grid-template-columns: repeat(var(--stages), minmax(0, 1fr)); gap: 14px; }
    ol { display: grid; gap: 6px; }
    ol li { display: flex; align-items: center; gap: 10px; min-height: var(--tap); padding: 8px 10px; background: var(--color-surface-raised); border-radius: 12px; }
    ol li span { display: grid; min-width: 0; overflow-wrap: anywhere; }
    ol li[data-moved] { box-shadow: inset 0 0 0 1.5px var(--color-go); }
    input { flex: none; width: 1.25rem; height: 1.25rem; accent-color: var(--color-go); }
    time { color: var(--color-text-soft); font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
    small { color: var(--color-text-muted); }
    small b { margin-right: 4px; padding: 1px 7px; background: var(--color-go); border-radius: var(--radius-pill); color: var(--color-on-neon); font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; }
    @media (max-width: 860px) {
      .sched-kpis { grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .sched-cols { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 700px) {
      .sched-kpis { grid-template-columns: minmax(0, 1fr); }
      .sched-stages { grid-template-columns: minmax(0, 1fr); }
    }
  `,
})
export class OrganizerProgramPage {
  readonly program = input.required<ProgramData>();
  /** Ciornele rămân cu bara generală; un eveniment publicat o primește pe a lui. */
  protected readonly navEvent = computed<NavEvent | undefined>(() => {
    const p = this.program();
    return p.draft ? undefined : { slug: p.id, title: p.title, hasProgram: true };
  });
  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly result = linkedSignal<ProgramData, OptimizedData | null>({ source: this.program, computation: () => null });
  protected readonly fixed = linkedSignal<ReadonlySet<string>>(() => new Set([...closers(this.program().sets), ...this.program().started]));
  /** Toate seturile au început sau s-au terminat: nu mai e nimic de mutat. */
  protected readonly begun = computed(() => this.program().sets.length > 0 && this.program().started.length === this.program().sets.length);
  protected readonly current = computed(() => byDay(this.program().sets));
  protected readonly proposed = computed(() => byDay(this.result()?.sets ?? []));
  private readonly byId = computed(() => new Map(this.program().sets.map((set) => [set.id, set])));
  /** Ce s-a mutat, ca „Artist: 18:00 → 21:15”, cu scena doar când se schimbă. */
  protected readonly moves = computed(() => (this.result()?.sets ?? []).flatMap((set) => {
    const before = this.movedFrom(set);
    if (!before) return [];
    const place = (one: ProgramSet) => one.start.slice(11) + (before.stage === set.stage ? '' : `, ${one.stage}`);
    return [{ id: set.id, name: this.nameOf(set.id), from: place(before), to: place(set) }];
  }));
  private readonly http = inject(HttpClient);

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().program.title} · Yey or Ney`));
  }

  protected nameOf(id: string) {
    const set = this.byId().get(id);
    return (set && this.program().names[set.artistId]) ?? id;
  }

  protected movedFrom(set: ProgramSet): ProgramSet | null {
    const before = this.byId().get(set.id)!;
    return before.start !== set.start || before.stage !== set.stage ? before : null;
  }

  protected toggle(id: string) {
    const fixed = new Set(this.fixed());
    if (!fixed.delete(id)) fixed.add(id);
    this.fixed.set(fixed);
  }

  protected run() {
    return this.act(async () => {
      this.result.set(null);
      this.result.set(await firstValueFrom(
        this.http.post<OptimizedData>(`/api/organizer/programs/${this.program().id}/optimize`, { fixed: [...this.fixed()] }),
      ));
    });
  }

  /** Citește ciorna din nou, ca să nu scrie peste alte modificări făcute între timp. */
  protected save(sets: ProgramSet[]) {
    return this.act(async () => {
      const url = `/api/organizer/drafts/${this.program().id}`;
      const draft = await firstValueFrom(this.http.get<DraftData>(url));
      await firstValueFrom(this.http.put(url, { ...draft, sets }));
      this.message.set(this.texts().program.saved);
    });
  }

  private async act(action: () => Promise<void>) {
    this.busy.set(true);
    this.message.set('');
    try {
      await action();
    } catch (error) {
      const limited = error instanceof HttpErrorResponse && error.status === 429;
      this.message.set(limited ? this.texts().program.limit : this.texts().failed);
    } finally {
      this.busy.set(false);
    }
  }
}
