import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, viewChild, type ElementRef } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { LucideSend } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { ArtistOption } from '@/domain/api';
import {
  addDays, breakEven, budgetTotal, DRAFT_LIMITS, MAX_BRIEF,
  type AiError, type ArtistNames, type BuildData, type DraftContent, type DraftData,
} from '@/domain/organizer';
import { CHANGEOVER, toLocal, toMinutes, type ProgramSet } from '@/domain/program';
import { I18n } from '../core/i18n';
import { organizerTexts } from '../core/organizer-texts';
import { OrganizerNav } from '../ui/organizer-nav';

type Field = 'title' | 'city' | 'venue' | 'startDate' | 'capacity' | 'price';

/** Asistentul propune, organizatorul corectează, apoi planul se salvează ca ciornă. */
@Component({
  selector: 'app-organizer-builder-page',
  imports: [LucideSend, OrganizerNav, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./organizer.css', './organizer-builder-page.css'],
  template: `
    @let t = texts().builder;
    <app-organizer-nav />
    <div class="eb">
      <section class="eb-chat" [attr.aria-busy]="busy()">
        <header class="eb-head">
          <p class="kicker">{{ t.assistant }}</p>
          <h1>{{ t.title }}</h1>
        </header>
        <div #log class="eb-log" tabindex="0" role="log" [attr.aria-label]="t.assistant">
          @if (!chat().length) {
            <div class="eb-welcome">
              <h2>{{ t.welcome }}</h2>
              <p class="muted">{{ t.lead }}</p>
              @if (!plan()) {
                <div class="eb-starters">
                  @for (starter of t.starters; track starter) {
                    <button type="button" [disabled]="busy()" (click)="send(starter)">{{ starter }}</button>
                  }
                </div>
                <button class="button" type="button" (click)="startEmpty()">{{ t.empty }}</button>
              }
            </div>
          }
          @for (line of chat(); track $index) {
            <p class="bubble" [class.mine]="line.mine"><span class="visually-hidden">{{ line.mine ? t.you : 'Gemini' }}: </span>{{ line.text }}</p>
          }
          @if (chat().length) { <p class="muted small">{{ texts().aiNote }}</p> }
        </div>
        <div>
          @if (plan() && chat().length) {
            <div class="eb-chips">
              @for (reply of t.replies; track reply) {
                <button type="button" [disabled]="busy()" (click)="send(reply)">{{ reply }}</button>
              }
            </div>
          }
          <p class="status" role="status">{{ thinking() ? t.working : aiMessage() }}</p>
        </div>
        <form class="eb-composer" (submit)="$event.preventDefault(); send(brief.value, brief)">
          <label class="visually-hidden" for="brief">{{ t.message }}</label>
          <textarea
            #brief id="brief" rows="1" required [maxLength]="maxBrief" [placeholder]="plan() ? t.change : t.ask"
            (keydown.enter)="$event.preventDefault(); send(brief.value, brief)"
          ></textarea>
          <button class="eb-send" type="submit" [disabled]="busy()" [attr.aria-label]="t.sendLabel"><svg lucideSend [size]="18" aria-hidden="true"></svg></button>
        </form>
      </section>

      <div class="eb-plan">
        @if (plan(); as p) {
          <div class="eb-two">
            <section class="card">
              <p class="kicker">{{ t.attendance }}</p>
              <strong class="eb-big go">{{ i18n.count(p.capacity) }}</strong>
              <p class="muted small">{{ t.attendanceNote }}</p>
            </section>
            <section class="card">
              <p class="kicker">{{ t.priceCard }}</p>
              <strong class="eb-big">{{ p.price ? i18n.money(p.price * 100) : t.free }}</strong>
              @if (tickets(); as count) {
                <p class="small" [class.notice]="count > p.capacity" [class.muted]="count <= p.capacity">{{ count > p.capacity ? t.over(i18n.count(count)) : t.breakEven(i18n.count(count), i18n.count(p.capacity)) }}</p>
              }
            </section>
          </div>

          <details class="card" [open]="!p.title || !chat().length">
            <summary>{{ p.title || t.details }}</summary>
            <p class="muted small">{{ t.estimates }}</p>
            <div class="fields">
              @for (field of fields; track field.key) {
                <div [class.wide]="field.key === 'title'">
                  <label [for]="'f-' + field.key">{{ t.fields[field.key] }}</label>
                  <input
                    [id]="'f-' + field.key" class="field" [type]="field.type" [value]="p[field.key]" min="0"
                    [attr.maxlength]="field.type === 'text' ? field.max : null" [attr.max]="field.type === 'number' ? field.max : null"
                    (change)="setField(field, $any($event.target))"
                  />
                </div>
              }
              <div class="wide">
                <label for="f-description">{{ t.fields.description }}</label>
                <textarea id="f-description" class="field" rows="4" [maxLength]="limits.description" [value]="p.description" (change)="patch({ description: $any($event.target).value })"></textarea>
              </div>
            </div>
          </details>

          <section class="card">
            <h2>{{ t.lineup }}</h2>
            <ul class="sets">
              @for (set of p.sets; track set.id) {
                @let name = names()[set.artistId] ?? set.artistId;
                <li>
                  <strong>{{ name }}</strong>
                  <label class="stage">{{ t.stage }} <input class="field" type="text" [value]="set.stage" [maxLength]="limits.stage" (change)="patchSet(set.id, { stage: $any($event.target).value })" /></label>
                  <label>{{ t.start }} <input class="field" type="datetime-local" [value]="set.start" (change)="patchSet(set.id, { start: $any($event.target).value })" /></label>
                  <label>{{ t.end }} <input class="field" type="datetime-local" [value]="set.end" (change)="patchSet(set.id, { end: $any($event.target).value })" /></label>
                  <button class="button" type="button" [attr.aria-label]="t.removeSet(name)" (click)="removeSet(set.id)">×</button>
                </li>
              } @empty { <li class="muted">{{ t.noSets }}</li> }
            </ul>
            <div class="row">
              <label class="visually-hidden" for="new-artist">{{ t.pick }}</label>
              <select #artist id="new-artist" class="field">
                <option value="">{{ t.pick }}</option>
                @for (option of artists(); track option.id) { <option [value]="option.id">{{ option.name }}</option> }
              </select>
              <button class="button" type="button" [disabled]="p.sets.length >= limits.sets" (click)="addSet(artist.value); artist.value = ''">{{ t.addSet }}</button>
            </div>
          </section>

          @if (p.sponsors.length) {
            <section class="card"><h2>{{ t.sponsors }}</h2><ul class="ideas">@for (idea of p.sponsors; track $index) { <li>{{ idea }}</li> }</ul></section>
          }

          <section class="card">
            <h2>{{ t.budget }}</h2>
            <ul class="costs">
              @for (cost of p.budget; track $index) {
                <li>
                  <input class="field" type="text" [attr.aria-label]="t.label" [value]="cost.label" [maxLength]="limits.label" (change)="patchCost($index, { label: $any($event.target).value })" />
                  <input class="field" type="number" min="0" [attr.aria-label]="cost.label + ' (' + t.amount + ')'" [value]="cost.amount" (change)="patchCost($index, { amount: whole($any($event.target).value) })" />
                  <button class="button" type="button" [attr.aria-label]="t.removeCost(cost.label)" (click)="removeCost($index)">×</button>
                </li>
              }
            </ul>
            <div class="row"><button class="button" type="button" [disabled]="p.budget.length >= limits.budget" (click)="addCost()">{{ t.addCost }}</button></div>
            <p class="eb-total"><span>{{ t.total }}</span><span>{{ i18n.money(total() * 100) }}</span></p>
          </section>

          @if (p.tips.length) {
            <section class="card"><h2>{{ t.tips }}</h2><ul class="ideas">@for (idea of p.tips; track $index) { <li>{{ idea }}</li> }</ul></section>
          }

          <button class="button primary eb-save" type="button" [disabled]="busy()" (click)="save()">{{ t.save }}</button>
          <p class="status" role="status">{{ message() }}</p>
          @if (savedId() && !dirty() && p.sets.length > 1) {
            <a class="button" [routerLink]="['/organizator/program', savedId()]">{{ t.optimize }}</a>
          }
          <p class="muted small">{{ t.private }}</p>
        } @else {
          <section class="card"><p class="muted">{{ t.emptyPlan }}</p></section>
        }
      </div>
    </div>
  `,
})
export class OrganizerBuilderPage {
  /** Ciorna deschisă din panou; null pentru un plan nou. */
  readonly draft = input.required<DraftData | null>();
  readonly artists = input.required<ArtistOption[]>();

  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly limits = DRAFT_LIMITS;
  protected readonly maxBrief = MAX_BRIEF;
  protected readonly fields: { key: Field; type: string; max: number }[] = [
    { key: 'title', type: 'text', max: DRAFT_LIMITS.title },
    { key: 'city', type: 'text', max: DRAFT_LIMITS.city },
    { key: 'venue', type: 'text', max: DRAFT_LIMITS.venue },
    { key: 'startDate', type: 'date', max: 0 },
    { key: 'capacity', type: 'number', max: DRAFT_LIMITS.capacity },
    { key: 'price', type: 'number', max: DRAFT_LIMITS.price },
  ];

  protected readonly plan = linkedSignal<DraftContent | null>(() => {
    const draft = this.draft();
    if (!draft) return null;
    return draft;
  });
  protected readonly savedId = linkedSignal(() => this.draft()?.id ?? null);
  protected readonly chat = signal<{ mine: boolean; text: string }[]>([]);
  protected readonly thinking = signal(false);
  protected readonly saving = signal(false);
  protected readonly busy = computed(() => this.thinking() || this.saving());
  protected readonly dirty = signal(false);
  protected readonly aiMessage = signal('');
  protected readonly message = signal('');
  protected readonly names = computed<ArtistNames>(() => Object.fromEntries(this.artists().map(({ id, name }) => [id, name])));
  protected readonly total = computed(() => budgetTotal(this.plan() ?? { budget: [] }));
  protected readonly tickets = computed(() => {
    const plan = this.plan();
    return plan && breakEven(plan);
  });

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.texts().builder.title} · Yey or Ney`));
  }

  protected startEmpty() {
    const startDate = addDays(new Date().toISOString().slice(0, 10), 60);
    this.plan.set({
      title: '', description: '', city: '', venue: '', startDate, capacity: 500, price: 80, sets: [], budget: [], sponsors: [], tips: [],
    });
  }

  /** Trimite un mesaj scris sau unul dintre cele propuse. */
  protected async send(text: string, brief?: HTMLTextAreaElement) {
    const message = text.trim().slice(0, MAX_BRIEF);
    if (!message || this.busy()) return;
    this.thinking.set(true);
    this.aiMessage.set('');
    try {
      const plan = this.plan();
      const built = await firstValueFrom(this.http.post<BuildData>('/api/organizer/build', { message, plan: plan?.title ? plan : undefined }));
      this.chat.update((lines) => [...lines, { mine: true, text: message }, { mine: false, text: built.reply }]);
      this.change(built.draft);
      if (brief) brief.value = '';
      // După randare, ultimul răspuns e cel vizibil.
      setTimeout(() => this.log()?.nativeElement.scrollTo({ top: 1e6 }));
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? (error.error?.error as AiError | 'invalid' | 'overlap' | undefined) : undefined;
      const t = this.texts();
      this.aiMessage.set(
        code === 'invalid' || code === 'overlap' ? t.builder[code] : code ? (t.ai[code] ?? t.failed) : t.failed,
      );
    } finally {
      this.thinking.set(false);
    }
  }

  protected whole(value: string) {
    return Math.max(0, Math.round(Number(value)) || 0);
  }

  protected setField({ key, type }: { key: Field; type: string }, input: HTMLInputElement) {
    this.patch({ [key]: type === 'number' ? this.whole(input.value) : input.value });
  }

  protected patch(changes: Partial<DraftContent>) {
    const plan = this.plan();
    if (plan) this.change({ ...plan, ...changes });
  }

  protected patchSet(id: string, changes: Partial<ProgramSet>) {
    this.patch({ sets: this.plan()!.sets.map((set) => (set.id === id ? { ...set, ...changes } : set)) });
  }

  protected removeSet(id: string) {
    this.patch({ sets: this.plan()!.sets.filter((set) => set.id !== id) });
  }

  /** Setul nou vine după ultimul, pe aceeași scenă. */
  protected addSet(artistId: string) {
    const plan = this.plan()!;
    if (!artistId) return;
    const last = [...plan.sets].sort((a, b) => a.end.localeCompare(b.end)).at(-1);
    const start = last ? toMinutes(last.end) + CHANGEOVER : toMinutes(`${plan.startDate}T20:00`);
    const next = 1 + Math.max(0, ...plan.sets.map((set) => Number(set.id.slice(1)) || 0));
    this.patch({
      sets: [...plan.sets, {
        id: `s${next}`, artistId, stage: last?.stage ?? this.texts().builder.mainStage, start: toLocal(start), end: toLocal(start + 60),
      }],
    });
  }

  protected addCost() {
    this.patch({ budget: [...this.plan()!.budget, { label: '', amount: 0 }] });
  }

  protected patchCost(index: number, changes: Partial<DraftContent['budget'][number]>) {
    this.patch({ budget: this.plan()!.budget.map((cost, i) => (i === index ? { ...cost, ...changes } : cost)) });
  }

  protected removeCost(index: number) {
    this.patch({ budget: this.plan()!.budget.filter((_, i) => i !== index) });
  }

  protected async save() {
    const t = this.texts();
    if (!this.plan()?.title.trim()) return void this.message.set(t.builder.noTitle);
    this.saving.set(true);
    this.message.set('');
    try {
      const id = this.savedId();
      if (id) await firstValueFrom(this.http.put(`/api/organizer/drafts/${id}`, this.plan()));
      else {
        const saved = await firstValueFrom(this.http.post<{ id: string }>('/api/organizer/drafts', this.plan()));
        this.savedId.set(saved.id);
      }
      this.dirty.set(false);
      this.message.set(t.builder.saved);
      // La reîncărcarea paginii se deschide ciorna, nu un plan gol.
      if (!id) void this.router.navigate([], { queryParams: { ciorna: this.savedId() }, replaceUrl: true });
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.error : undefined;
      this.message.set(
        code === 'overlap' ? t.builder.overlap : code === 'invalid' ? t.builder.invalid
        : code === 'too-many' ? t.builder.tooMany : t.failed,
      );
    } finally {
      this.saving.set(false);
    }
  }

  private change(plan: DraftContent) {
    this.plan.set(plan);
    this.dirty.set(true);
    this.message.set('');
  }
}
