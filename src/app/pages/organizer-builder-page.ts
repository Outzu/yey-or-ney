import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DOCUMENT, effect, inject, input, linkedSignal, signal, untracked, viewChild, type ElementRef } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { LucideArrowUp, LucideCalendar, LucideCheck, LucideExternalLink, LucideImagePlus, LucideListOrdered, LucideMapPin, LucideMusic, LucidePencil, LucideRotateCcw, LucideSend, LucideTicket, LucideTicketPlus, LucideTrash2, LucideUsers, LucideWandSparkles } from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import type { ArtistOption } from '@/domain/api';
import {
  addDays, BUYER_LIMITS, DRAFT_LIMITS, type InsightsData, MAX_BRIEF, TICKET_KINDS, type TicketPlan,
  type AiError, type ArtistNames, type BuildData, type DraftContent, type DraftData, type OrganizerData,
} from '@/domain/organizer';
import { planReport, replyBlocks, type ReplyBlock } from '@/domain/plan-report';
import { CHANGEOVER, toLocal, toMinutes, type ProgramSet } from '@/domain/program';
import type { Suggestion } from '@/domain/insights';
import { placeOf, ticketsOf } from '@/domain/publish';
import { EVENT_KINDS } from '@/domain/types';
import { builderTexts } from '../core/builder-texts';
import { toJpeg } from '../core/photo';
import { organizerPanelTexts } from '../core/organizer-panel-texts';
import { I18n } from '../core/i18n';
import { liveTexts } from '../core/live-texts';
import { organizerTexts } from '../core/organizer-texts';
import { SiteEditor } from '../ui/site-editor';

type Field = 'title' | 'city' | 'venue' | 'startDate' | 'capacity' | 'price';

/** Asistentul propune, organizatorul corectează, apoi planul se salvează ca ciornă. */
@Component({
  selector: 'app-organizer-builder-page',
  imports: [NgTemplateOutlet, LucideArrowUp, LucideCalendar, LucideCheck, LucideExternalLink, LucideImagePlus, LucideListOrdered, LucideMapPin, LucideMusic, LucidePencil, LucideRotateCcw, LucideSend, LucideTicket, LucideTicketPlus, LucideTrash2, LucideUsers, LucideWandSparkles, RouterLink, SiteEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./organizer-builder-page.css', './organizer-builder-plan.css', './organizer-builder-edit.css', './organizer-builder-insights.css'],
  template: `
    @let t = texts().builder;
    @let b = ui();
    @let p = plan();
    @let r = report();
    @if (!open()) {
      <section class="eb-hero">
        <a class="back" routerLink="/organizator">{{ b.back }}</a>
        <p class="kicker">{{ b.kicker }}</p>
        <h1>{{ b.title }}</h1>
        <p class="muted">{{ b.lead }}</p>
        <a class="button primary eb-new" routerLink="/organizator/constructor" [queryParams]="{ nou: 1 }"><svg lucideWandSparkles aria-hidden="true"></svg> {{ b.newPlan }}</a>
      </section>

      <section class="eb-plans">
        <h2>{{ b.plans }} <span>{{ saved().length }}</span></h2>
        <p class="status" role="status">{{ message() }}</p>
        <ul>
          @for (one of saved(); track one.id) {
            <li class="eb-draft">
                <span class="eb-draft-icons">
                  @if (one.sets > 1) { <a class="eb-icon" [routerLink]="['/organizator/program', one.id]" [attr.aria-label]="t.optimize" [title]="t.optimize"><svg lucideListOrdered aria-hidden="true"></svg></a> }
                  @if (one.sets) { <a class="eb-icon" [routerLink]="['/organizator/public', one.id]" [attr.aria-label]="b.plansAudience" [title]="b.plansAudience"><svg lucideUsers aria-hidden="true"></svg></a> }
                  <button class="eb-icon danger" type="button" [disabled]="busy()" [attr.aria-label]="b.deletePlan" [title]="b.deletePlan" (click)="removeDraft(one)"><svg lucideTrash2 aria-hidden="true"></svg></button>
                </span>
              <a class="eb-cover" routerLink="/organizator/constructor" [queryParams]="{ ciorna: one.id }" [attr.aria-label]="one.title">
                @if (one.photo) { <img [src]="one.photo" alt="" loading="lazy" /> } @else { <span aria-hidden="true">{{ one.title.slice(0, 1) || '?' }}</span> }
                <em [class.live]="one.published">{{ one.published ? pub().publish.published : pub().audience.draft }}</em>
              </a>
              <div class="eb-draft-body">
                <a class="eb-draft-title" routerLink="/organizator/constructor" [queryParams]="{ ciorna: one.id }">{{ one.title || b.noName }}</a>
                <ul class="eb-draft-meta">
                  <li><svg lucideCalendar aria-hidden="true"></svg> {{ i18n.fullDate(one.startDate) }}</li>
                  <li><svg lucideMapPin aria-hidden="true"></svg> {{ one.city || b.noCity }}@if (one.venue) { · {{ one.venue }} }</li>
                  <li><svg lucideMusic aria-hidden="true"></svg> {{ texts().panel.sets(one.sets) }}</li>
                  <li><svg lucideTicket aria-hidden="true"></svg> {{ b.fromPrice(i18n.count(one.price)) }}</li>
                </ul>
              </div>
              <div class="eb-draft-foot">
                <a class="button primary" routerLink="/organizator/constructor" [queryParams]="{ ciorna: one.id }"><svg lucidePencil aria-hidden="true"></svg> {{ b.openPlan }}</a>
                @if (one.published) {
                  <a class="button" [routerLink]="['/evenimente', one.published]"><svg lucideExternalLink aria-hidden="true"></svg> {{ b.viewPage }}</a>
                } @else if (one.sets) {
                  <button class="button ai" type="button" [disabled]="busy()" (click)="publishOne(one.id, one.title)"><svg lucideSend aria-hidden="true"></svg> {{ b.publishShort }}</button>
                }
              </div>
            </li>
          } @empty { <li class="eb-none muted">{{ b.plansEmpty }}</li> }
        </ul>
      </section>
    } @else {
    <ng-template #editor>
      @if (plan(); as p) {
            <p class="muted small">{{ t.estimates }}</p>
            <div class="fields">
              @for (field of fields; track field.key) {
                @if (field.key !== 'price') {
                <div [class.wide]="field.key === 'title'">
                  <label [for]="'f-' + field.key">{{ t.fields[field.key] }}</label>
                  <input
                    [id]="'f-' + field.key" class="field" [type]="field.type" [value]="p[field.key]" min="0"
                    [attr.maxlength]="field.type === 'text' ? field.max : null" [attr.max]="field.type === 'number' ? field.max : null"
                    (change)="setField(field, $any($event.target))"
                  />
                </div>
                }
              }
              <div>
                <label for="f-endDate">{{ b.endDate }}</label>
                <input id="f-endDate" class="field" type="date" [min]="p.startDate" [value]="p.endDate ?? p.startDate" (change)="setEnd($any($event.target).value)" />
              </div>
              <div>
                <label for="f-kind">{{ b.kind }}</label>
                <select id="f-kind" class="field" (change)="patch({ kind: $any($event.target).value })">
                  @for (kind of eventKinds; track kind) { <option [value]="kind" [selected]="kind === (p.kind ?? 'music')">{{ b.kinds[kind] }}</option> }
                </select>
              </div>
              <div>
                <label for="f-organizer">{{ b.organizer }}</label>
                <input id="f-organizer" class="field" type="text" [maxLength]="limits.organizer" [placeholder]="b.organizerHint" [value]="p.organizer ?? ''" (change)="patch({ organizer: $any($event.target).value.trim() })" />
              </div>
              <div>
                <label for="f-partner">{{ b.partner }}</label>
                <input id="f-partner" class="field" type="text" [maxLength]="limits.organizer" [placeholder]="b.partnerHint" [value]="p.partner ?? ''" (change)="patch({ partner: $any($event.target).value.trim() })" />
              </div>
              <div class="wide">
                <label for="f-description">{{ t.fields.description }}</label>
                <textarea id="f-description" class="field" rows="4" [maxLength]="limits.description" [value]="p.description" (change)="patch({ description: $any($event.target).value })"></textarea>
              </div>
            </div>
            <h4>{{ t.program }}</h4>
            <ul class="sets">
              @for (set of p.sets; track set.id) {
                @let name = names()[set.artistId] ?? set.artistId;
                <li>
                  <strong>{{ name }}</strong>
                  <button class="set-x" type="button" [attr.aria-label]="t.removeSet(name)" [title]="t.removeSet(name)" (click)="removeSet(set.id)">×</button>
                  <label class="stage">{{ t.stage }} <input class="field" type="text" [value]="set.stage" [maxLength]="limits.stage" (change)="patchSet(set.id, { stage: $any($event.target).value })" /></label>
                  <label>{{ t.start }} <input class="field" type="datetime-local" [value]="set.start" (change)="patchSet(set.id, { start: $any($event.target).value })" /></label>
                  <label>{{ t.end }} <input class="field" type="datetime-local" [value]="set.end" (change)="patchSet(set.id, { end: $any($event.target).value })" /></label>
                </li>
              } @empty { <li class="muted">{{ t.noSets }}</li> }
            </ul>
            @if ((p.kind ?? 'music') === 'music') {
              <div class="row">
                <label class="visually-hidden" for="new-artist">{{ t.pick }}</label>
                <select #artist id="new-artist" class="field">
                  <option value="">{{ t.pick }}</option>
                  @for (option of artists(); track option.id) { <option [value]="option.id">{{ option.name }}</option> }
                </select>
                <button class="button" type="button" [disabled]="p.sets.length >= limits.sets" (click)="addSet(artist.value); artist.value = ''">{{ t.addSet }}</button>
              </div>
            }
            <div class="row">
              <label class="visually-hidden" for="new-performer">{{ b.performer[p.kind ?? 'music'] }}</label>
              <input #performer id="new-performer" class="field" type="text" [maxLength]="limits.performer" [placeholder]="b.performer[p.kind ?? 'music']" (keydown.enter)="$event.preventDefault(); addPerformer(performer.value); performer.value = ''" />
              <button class="button" type="button" [disabled]="p.sets.length >= limits.sets" (click)="addPerformer(performer.value); performer.value = ''">{{ b.addPerformer }}</button>
            </div>
            <p class="small muted">{{ b.performerNote[(p.kind ?? 'music') === 'music' ? 'music' : 'other'] }}</p>
            <h4>{{ live().editor }}</h4>
            <app-site-editor [site]="p.site" [city]="p.city" (changed)="patch({ site: $event })" />
            <h4>{{ b.tickets }}</h4>
            <label class="eb-check">
              <input type="checkbox" [checked]="!!p.free" (change)="setFree($any($event.target).checked)" />
              <span><strong>{{ b.freeEntry }}</strong> <small class="muted">{{ b.freeEntryNote }}</small></span>
            </label>
            @if (!p.free) {
            @if (!p.tickets?.length) {
              <div class="fields eb-single">
                <div>
                  <label for="f-price">{{ b.singlePrice }}</label>
                  <input id="f-price" class="field" type="number" min="0" [max]="limits.price" [value]="p.price" (change)="patch({ price: whole($any($event.target).value) })" />
                </div>
                <p class="small muted">{{ b.singlePriceNote(i18n.count(p.capacity)) }}</p>
              </div>
            }
            <p class="small muted">{{ b.ticketsLead }}</p>
            <ul class="tix">
              @for (ticket of p.tickets ?? []; track ticket.id) {
                <li>
                  <input class="field" type="text" [attr.aria-label]="b.ticketName" [value]="ticket.name" [maxLength]="limits.ticket" (change)="patchTicket(ticket.id, { name: $any($event.target).value })" />
                  <select class="field" [attr.aria-label]="b.ticketKind" [value]="ticket.kind" [disabled]="!p.endDate" [title]="p.endDate ? b.ticketKind : b.oneDayKinds" (change)="patchTicket(ticket.id, { kind: $any($event.target).value })">
                    @for (kind of kinds; track kind) { <option [value]="kind" [selected]="kind === ticket.kind">{{ b.ticketKinds[kind] }}</option> }
                  </select>
                  <input class="field" type="number" min="0" [attr.aria-label]="b.ticketPrice" [title]="b.ticketPrice" [value]="ticket.price" (change)="patchTicket(ticket.id, { price: whole($any($event.target).value) })" />
                  <input class="field" type="number" min="1" [attr.aria-label]="b.ticketLimit" [title]="b.ticketLimit" [value]="ticket.capacity" (change)="patchTicket(ticket.id, { capacity: whole($any($event.target).value) || 1 })" />
                  <button class="set-x" type="button" [attr.aria-label]="b.removeTicket(ticket.name)" [title]="b.removeTicket(ticket.name)" (click)="removeTicket(ticket.id)">×</button>
                  <input class="field tix-details" type="text" [attr.aria-label]="b.ticketDetails" [placeholder]="b.ticketDetails" [value]="ticket.details ?? ''" [maxLength]="limits.ticketDetails" (change)="patchTicket(ticket.id, { details: $any($event.target).value.trim() })" />
                </li>
              }
            </ul>
            @if (p.tickets?.length) { <p class="small muted">{{ b.ticketsTotal(i18n.count(ticketsTotal())) }}</p> }
            <div class="row">
              <button class="button" type="button" [disabled]="(p.tickets?.length ?? 0) >= limits.tickets" (click)="addTicket()">{{ b.addTicket }}</button>
              @if (!p.tickets?.length && p.prices?.length) { <button class="button" type="button" (click)="ticketsFromTiers()">{{ b.fromTiers }}</button> }
            </div>
            }
            <div class="fields">
              @if (!p.free) {
              <div>
                <label for="f-saleStart">{{ b.saleStart }}</label>
                <input id="f-saleStart" class="field" type="datetime-local" [value]="p.saleStart ?? ''" (change)="patch({ saleStart: $any($event.target).value.slice(0, 16) })" />
              </div>
              <div>
                <label for="f-maxPerBuyer">{{ b.maxPerBuyer }}</label>
                <select id="f-maxPerBuyer" class="field" (change)="patch({ maxPerBuyer: whole($any($event.target).value) })">
                  @for (n of buyerLimits; track n) { <option [value]="n" [selected]="n === (p.maxPerBuyer ?? 6)">{{ n }}</option> }
                </select>
              </div>
              <p class="wide small muted">{{ b.saleStartHint }}</p>
              }
              <div class="wide">
                <label for="f-rules">{{ b.rules }}</label>
                <textarea id="f-rules" class="field" rows="4" [maxLength]="limits.rules" [placeholder]="b.rulesHint" [value]="p.rules ?? ''" (change)="patch({ rules: $any($event.target).value })"></textarea>
                <p class="small muted">{{ b.rulesNote }}</p>
              </div>
            </div>
            <h4>{{ t.budget }}</h4>
            <ul class="costs">
              @for (cost of p.budget; track $index) {
                <li>
                  <input class="field" type="text" [attr.aria-label]="t.label" [value]="cost.label" [maxLength]="limits.label" (change)="patchCost($index, { label: $any($event.target).value })" />
                  <input class="field" type="number" min="0" [attr.aria-label]="cost.label + ' (' + t.amount + ')'" [value]="cost.amount" (change)="patchCost($index, { amount: whole($any($event.target).value) })" />
                  <button class="set-x" type="button" [attr.aria-label]="t.removeCost(cost.label)" [title]="t.removeCost(cost.label)" (click)="removeCost($index)">×</button>
                </li>
              }
            </ul>
            <div class="row"><button class="button" type="button" [disabled]="p.budget.length >= limits.budget" (click)="addCost()">{{ t.addCost }}</button></div>
      }
    </ng-template>
    <div class="eb-modal" role="dialog" aria-modal="true" [attr.aria-label]="b.title">
      <header class="eb-top">
        <span class="kicker">{{ b.kicker }}</span>
        <strong>{{ p?.title || b.noName }}</strong>
        <div class="eb-mode" role="group" [attr.aria-label]="b.modeLabel">
          <button type="button" [class.on]="!manual()" [attr.aria-pressed]="!manual()" (click)="manual.set(false)"><svg lucideWandSparkles aria-hidden="true"></svg> {{ b.modeAi }}</button>
          <button type="button" [class.on]="manual()" [attr.aria-pressed]="manual()" (click)="toForm()">{{ b.modeForm }}</button>
        </div>
        <button class="button eb-x" type="button" [attr.aria-label]="b.close" [title]="b.close" (click)="close()">×</button>
      </header>
    <div class="eb" [class.form]="manual()">
      @if (!manual()) {
      <section class="eb-chat" [attr.aria-label]="b.chat" [attr.aria-busy]="thinking()">
        <div #log class="eb-log" tabindex="0" role="log" [attr.aria-label]="b.chat">
          @if (!chat().length && !thinking()) {
            <div class="eb-welcome">
              <span class="ai-orb big" aria-hidden="true"><i></i><i></i></span>
              <h2>{{ b.welcome }}</h2>
              <p class="muted">{{ b.welcomeSub }}</p>
              <div class="eb-starters">
                @for (starter of b.starters; track starter) {
                  <button type="button" [disabled]="busy()" (click)="send(starter)">{{ starter }}</button>
                }
              </div>
              @if (!p) { <button class="eb-manual" type="button" (click)="startEmpty()">{{ b.manual }}</button> }
            </div>
          }
          @for (line of chat(); track $index) {
            <div class="eb-msg" [class.user]="line.mine" [class.ai]="!line.mine">
              @if (!line.mine) { <span class="ai-orb" aria-hidden="true"><i></i><i></i></span> }
              <div class="eb-bubble">
                <span class="visually-hidden">{{ line.mine ? b.you : b.assistant }}: </span>
                @for (block of line.blocks; track $index) {
                  @if (block.kind === 'p') {
                    <p>@for (part of block.parts; track $index) {<span [class.b]="part.bold">{{ part.text }}</span>}</p>
                  } @else if (block.kind === 'ol') {
                    <ol>@for (item of block.items; track $index) { <li>@for (part of item; track $index) {<span [class.b]="part.bold">{{ part.text }}</span>}</li> }</ol>
                  } @else {
                    <ul>@for (item of block.items; track $index) { <li>@for (part of item; track $index) {<span [class.b]="part.bold">{{ part.text }}</span>}</li> }</ul>
                  }
                }
                @if (line.steps.length) {
                  <div class="eb-used">@for (step of line.steps; track step) { <span><svg lucideCheck aria-hidden="true"></svg> {{ step }}</span> }</div>
                }
              </div>
            </div>
          }
          @if (thinking()) {
            <div class="eb-msg ai">
              <span class="ai-orb" aria-hidden="true"><i></i><i></i></span>
              <div class="eb-bubble eb-thinking">
                <span class="eb-dots" role="img" [attr.aria-label]="b.thinking"><i></i><i></i><i></i></span>
                <div class="eb-used live">
                  @for (step of b.steps.slice(0, step() + 1); track step) {
                    <span [class.now]="$last">
                      @if ($last) { <svg lucideWandSparkles aria-hidden="true"></svg> } @else { <svg lucideCheck aria-hidden="true"></svg> }
                      {{ step }}
                    </span>
                  }
                </div>
              </div>
            </div>
          }
        </div>
        @if (chat().length) {
          <div class="eb-quick">
            @for (reply of b.quick; track reply) { <button type="button" [disabled]="busy()" (click)="send(reply)">{{ reply }}</button> }
          </div>
        }
        <p class="eb-error" role="alert">{{ aiMessage() }}</p>
        <form class="eb-input" (submit)="$event.preventDefault(); send(text())">
          <textarea
            #brief rows="1" [maxLength]="maxBrief" [value]="text()" [placeholder]="chat().length ? b.placeholderMore : b.placeholder" [attr.aria-label]="b.placeholder"
            (input)="text.set(brief.value)" (keydown.enter)="enter($event)"
          ></textarea>
          <button class="eb-send" type="submit" [disabled]="busy() || !text().trim()" [attr.aria-label]="b.send"><svg lucideArrowUp aria-hidden="true"></svg></button>
        </form>
        <p class="eb-demo">{{ b.demo }}</p>
      </section>
      } @else {
      <section class="eb-card eb-edit eb-form" [attr.aria-label]="b.formTitle">
        <div class="eb-form-head">
          <h2>{{ b.formTitle }}</h2>
          <p class="muted">{{ b.formLead }}</p>
        </div>
        <h4>{{ b.photoTitle }}</h4>
        <div class="eb-photo">
          <div class="eb-photo-frame" [class.empty]="!photoUrl()">
            @if (photoUrl(); as src) { <img [src]="src" [alt]="b.photoTitle" /> } @else { <svg lucideImagePlus aria-hidden="true"></svg> }
          </div>
          <div class="eb-photo-side">
            <label class="button" [class.disabled]="busy()">
              <input class="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" [disabled]="busy()" (change)="upload($event)" />
              <svg lucideImagePlus aria-hidden="true"></svg> {{ photoUrl() ? b.photoChange : b.photoAdd }}
            </label>
            @if (photoUrl()) { <button class="button" type="button" [disabled]="busy()" (click)="removePhoto()">{{ b.photoRemove }}</button> }
            <p class="small muted">{{ b.photoHint }}</p>
            <p class="status" role="status">{{ photoMessage() }}</p>
          </div>
        </div>
        <ng-container [ngTemplateOutlet]="editor" />
      </section>
      }

      <aside class="eb-plan" [attr.aria-label]="b.plan">
        <div class="eb-plan-head">
          <span class="kicker">{{ b.plan }}</span>
          @if (chat().length || p) {
            <button type="button" class="eb-reset" [disabled]="busy()" (click)="reset()"><svg lucideRotateCcw aria-hidden="true"></svg> {{ b.reset }}</button>
          }
        </div>
        <h2 [class.muted]="!p?.title">{{ p?.title || b.noName }}</h2>
        <div class="eb-facts">
          <span [class.empty]="!p?.city"><svg lucideMapPin aria-hidden="true"></svg> {{ p?.city || b.noCity }}@if (p?.venue) { · {{ p!.venue }} }</span>
          <span [class.empty]="!p"><svg lucideCalendar aria-hidden="true"></svg> {{ p ? dates() : b.noDates }}@if (r && r.days > 1) { · {{ b.nDays(r.days) }} }</span>
          <span [class.empty]="!p?.capacity"><svg lucideUsers aria-hidden="true"></svg> {{ p?.capacity ? b.capacity(i18n.count(p!.capacity)) : b.noCapacity }}</span>
        </div>

        @if (p && insights(); as n) {
          <section class="eb-card eb-stats">
            <h3>{{ b.statsTitle }}</h3>
            <dl>
              <div><dt>{{ b.statReach }}</dt><dd>{{ i18n.count(n.audience.reach) }}</dd><small>{{ b.statPool(i18n.count(n.audience.pool)) }}</small></div>
              <div [class.warn]="n.fill !== null && n.fill < 60" [class.good]="n.fill !== null && n.fill >= 90">
                <dt>{{ b.statFill }}</dt><dd>{{ n.fill === null ? '–' : n.fill + '%' }}</dd><small>{{ b.statSeats(i18n.count(p.capacity)) }}</small>
              </div>
              @if (!p.free) {
                <div><dt>{{ b.statPotential }}</dt><dd>{{ i18n.money(n.money.potential * 100) }}</dd><small>{{ b.statAverage(i18n.money(n.money.averagePrice * 100)) }}</small></div>
                <div><dt>{{ b.statExpected }}</dt><dd>{{ i18n.money(n.money.expected * 100) }}</dd><small>{{ b.statExpectedNote }}</small></div>
              }
              <div><dt>{{ b.statCosts }}</dt><dd>{{ i18n.money(n.money.costs * 100) }}</dd><small>{{ b.statCostsNote(p.budget.length) }}</small></div>
              @if (!p.free) {
                <div [class.good]="n.money.result > 0" [class.bad]="n.money.result < 0">
                  <dt>{{ b.statResult }}</dt><dd>{{ n.money.result < 0 ? '−' : '' }}{{ i18n.money(abs(n.money.result) * 100) }}</dd>
                  <small>{{ n.money.breakEven === null ? '' : b.statBreakEven(i18n.count(n.money.breakEven)) }}</small>
                </div>
              }
            </dl>
            <p class="small muted">{{ b.statsNote }}</p>
          </section>

          <section class="eb-card eb-aud">
            <h3>{{ b.audTitle }}</h3>
            @if (n.audience.reach) {
              <div class="eb-aud-grid">
                <div>
                  <h4>{{ b.audSegments }}</h4>
                  <ul class="eb-meter">
                    @for (one of n.audience.segments; track one.id) {
                      <li>
                        <span>{{ one.name }} <em [attr.data-verdict]="one.verdict">{{ one.score }}%</em></span>
                        <b>{{ i18n.count(one.reach) }}</b>
                        <i><u [style.width.%]="one.members ? (one.reach / one.members) * 100 : 0"></u></i>
                      </li>
                    }
                  </ul>
                </div>
                <div>
                  <h4>{{ b.audArtists }}</h4>
                  <ul class="eb-meter">
                    @for (one of n.audience.artists.slice(0, 6); track one.name) {
                      <li><span>{{ one.name }}</span><b>{{ i18n.count(one.reach) }}</b><i><u [style.width.%]="(one.reach / n.audience.artists[0]!.reach) * 100"></u></i></li>
                    }
                  </ul>
                </div>
                <div>
                  <h4>{{ b.audCities }}</h4>
                  <ul class="eb-meter">
                    @for (one of n.audience.cities.slice(0, 6); track one.city) {
                      <li [class.here]="one.city.toLowerCase() === p.city.trim().toLowerCase()"><span>{{ one.city }}</span><b>{{ i18n.count(one.reach) }}</b><i><u [style.width.%]="(one.reach / n.audience.cities[0]!.reach) * 100"></u></i></li>
                    }
                  </ul>
                </div>
              </div>
            } @else {
              <p class="small muted">{{ b.audEmpty }}</p>
            }
            <p class="small muted">{{ b.audNote }}</p>
          </section>

          @if (n.suggestions.length) {
            <section class="eb-card eb-sug">
              <h3>{{ b.sugTitle }} <span class="eb-count">{{ n.suggestions.length }}</span></h3>
              <ul>
                @for (one of n.suggestions; track $index) {
                  <li [attr.data-kind]="one.kind">
                    <p>{{ suggestionText(one, n.names) }}</p>
                    @if (b.sugApply[one.kind]; as label) { <button class="button" type="button" (click)="applySuggestion(one)">{{ label }}</button> }
                  </li>
                }
              </ul>
            </section>
          }
        }

        <section class="eb-card eb-att">
          <h3>{{ b.attTitle }}</h3>
          @if (p?.attendance; as att) {
            <div class="eb-big">
              <strong>~{{ i18n.count(att.mid) }}</strong>
              <span class="muted">{{ b.attRange(i18n.count(att.low), i18n.count(att.high)) }}</span>
            </div>
            @if (r?.fill; as fill) {
              <div class="eb-bar" [class.over]="fill > 100"><i [style.width.%]="fill > 100 ? 100 : fill"></i></div>
              <p class="small muted">{{ fill > 100 ? b.attOver(fill) : b.attFill(fill, i18n.count(p!.capacity)) }}</p>
            }
            <p class="small muted">{{ b.attNote }}</p>
          } @else {
            <p class="small muted">{{ b.attEmpty }}</p>
          }
        </section>

        <section class="eb-card">
          <h3>{{ b.lineupTitle }} @if (r?.lineup?.length; as count) { <span class="eb-count">{{ count }}</span> }</h3>
          @if (r?.lineup?.length) {
            <ul class="eb-lineup">
              @for (row of r!.lineup; track row.set.id) {
                <li>
                  <span class="eb-bill" [attr.data-bill]="row.billing">{{ b.billing[row.billing] }}</span>
                  <b>{{ names()[row.set.artistId] ?? row.set.artistId }}</b>
                  <span class="muted small">@if (r!.days > 1) { {{ b.dayN(row.day) }} · } {{ row.set.stage }} · {{ row.set.start.slice(11) }}–{{ row.set.end.slice(11) }}</span>
                </li>
              }
            </ul>
            <p class="small muted eb-feeline">{{ b.lineupNote }}</p>
          } @else {
            <p class="small muted">{{ b.lineupEmpty }}</p>
          }
        </section>

        @if (p) {
          <section class="eb-card">
            <h3>{{ b.priceTitle }}</h3>
            <div class="eb-price">
              @for (tier of p.prices ?? []; track $index) {
                <div [class.go]="tier.price === p.price"><span class="muted small">{{ tier.label }}</span><strong>{{ tier.price ? i18n.money(tier.price * 100) : b.free }}</strong></div>
              } @empty {
                <div class="go"><span class="muted small">{{ b.priceNow }}</span><strong>{{ shownPrice() ? i18n.money(shownPrice() * 100) : b.free }}</strong></div>
              }
            </div>
            @if (p.prices?.length) { <p class="small muted">{{ b.priceNote }}</p> }
          </section>
        }

        <section class="eb-card">
          <h3>{{ b.sponsorsTitle }}</h3>
          @if (p?.sponsors?.length) {
            <ul class="eb-sponsors">@for (idea of p!.sponsors; track $index) { <li>{{ idea }}</li> }</ul>
            <p class="small muted">{{ b.sponsorsNote }}</p>
          } @else {
            <p class="small muted">{{ b.sponsorsEmpty }}</p>
          }
        </section>

        @if (p && r && p.budget.length) {
          <section class="eb-card eb-budget">
            <h3>{{ b.budgetTitle }}</h3>
            <dl>
              @for (cost of p.budget; track $index) { <div><dt>{{ cost.label }}</dt><dd>−{{ i18n.money(cost.amount * 100) }}</dd></div> }
              @if (r.tickets !== null && r.result !== null) {
                <div><dt>{{ b.bTickets }}</dt><dd>+{{ i18n.money(r.tickets * 100) }}</dd></div>
                <div class="total" [class.pos]="r.result >= 0" [class.neg]="r.result < 0"><dt>{{ b.bResult }}</dt><dd>{{ r.result > 0 ? '+' : r.result < 0 ? '−' : '' }}{{ i18n.money(abs(r.result) * 100) }}</dd></div>
              } @else {
                <div class="total"><dt>{{ b.bCosts }}</dt><dd>{{ i18n.money(r.costs * 100) }}</dd></div>
              }
            </dl>
            @if (r.breakEvenPrice !== null) { <p class="small muted">{{ b.bBreakEven(i18n.money(r.breakEvenPrice * 100)) }}</p> }
          </section>
        }

        @if (p?.tips?.length) {
          <section class="eb-card"><h3>{{ b.tipsTitle }}</h3><ul class="eb-tips">@for (idea of p!.tips; track $index) { <li>{{ idea }}</li> }</ul></section>
        }

        @if (p) {
          @if (!manual()) {
            <details class="eb-card eb-edit"><summary>{{ b.edit }}</summary><ng-container [ngTemplateOutlet]="editor" /></details>
          }
        }

        @if (p) {
          <section class="eb-card eb-ready">
            <h3>{{ b.readyTitle }}</h3>
            <ul>
              @for (item of checks(); track item.key) {
                <li [class.ok]="item.ok" [class.opt]="item.key === 'photo'"><span aria-hidden="true">{{ item.ok ? '✓' : '○' }}</span> {{ b.checks[item.key] }}</li>
              }
            </ul>
          </section>
        }

        <div class="eb-create">
          <button class="button primary" type="button" [disabled]="busy() || !ready()" (click)="save()"><svg lucideTicketPlus aria-hidden="true"></svg> {{ b.create }}</button>
          <p class="status" role="status">{{ message() }}</p>
          <p class="small muted">{{ ready() ? b.createHint : b.createNeed }}</p>
          @if (savedId() && !dirty() && p && p.sets.length > 1) {
            <a class="button" [routerLink]="['/organizator/program', savedId()]">{{ t.optimize }}</a>
          }
          @if (savedId() && !dirty() && p && p.sets.length) {
            <a class="button" [routerLink]="['/organizator/public', savedId()]">{{ b.plansAudience }}</a>
          }
          @if (savedId() && p) {
            @if (publishedSlug(); as slug) {
              <a class="button" [routerLink]="['/evenimente', slug]">{{ pub().publish.page }}</a>
            } @else {
              <button class="button ai" type="button" [disabled]="busy() || !canPublish()" (click)="publish()">{{ pub().publish.publish }}</button>
              <p class="small muted">{{ pub().publish.hint }}</p>
            }
          }
        </div>
      </aside>
    </div>
    </div>
    }
  `,
})
export class OrganizerBuilderPage {
  /** Ciorna deschisă din panou; null pentru un plan nou. */
  readonly draft = input.required<DraftData | null>();
  readonly artists = input.required<ArtistOption[]>();
  readonly organizer = input.required<OrganizerData>();
  /** Din adresă: ciorna deschisă sau un plan nou. Fără niciuna, pagina arată lista de ciorne. */
  readonly ciorna = input<string>();
  readonly nou = input<string>();
  protected readonly open = computed(() => !!this.ciorna() || !!this.nou());
  /** Ciornele salvate, cu cea tocmai salvată pusă prima, fără să reîncărcăm pagina. */
  protected readonly saved = linkedSignal(() => this.organizer().drafts);

  protected readonly i18n = inject(I18n);
  protected readonly texts = organizerTexts();
  protected readonly ui = builderTexts();
  protected readonly limits = DRAFT_LIMITS;
  protected readonly eventKinds = EVENT_KINDS;
  protected readonly buyerLimits = BUYER_LIMITS;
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
    // Discuția stă separat de plan: se salvează cu el, dar nu pleacă înapoi spre asistent.
    const plan: DraftData = { ...draft };
    delete plan.chat;
    return plan;
  });
  protected readonly savedId = linkedSignal(() => this.draft()?.id ?? null);
  /** Discuția salvată cu ciorna reapare la deschidere; text e forma în care se salvează. */
  protected readonly chat = linkedSignal<{ mine: boolean; text: string; blocks: ReplyBlock[]; steps: string[] }[]>(() =>
    (this.draft()?.chat ?? []).map(({ mine, text }) => ({ mine, text, blocks: mine ? [{ kind: 'p', parts: [{ text, bold: false }] }] : replyBlocks(text), steps: [] })));
  private content(): DraftContent {
    const chat = this.chat().slice(-DRAFT_LIMITS.chat).map(({ mine, text }) => ({ mine, text: text.slice(0, DRAFT_LIMITS.chatLine) }));
    return { ...this.plan()!, ...(chat.length && { chat }) };
  }
  /** Ce e scris în căsuța de mesaj. */
  protected readonly text = signal('');
  /** La al câtelea pas a ajuns asistentul, cât timp lucrează. */
  protected readonly live = liveTexts();
  protected readonly step = signal(0);
  /** Editorul de mână stă deschis când planul a pornit fără AI. */
  protected readonly manual = signal(false);
  protected readonly report = computed(() => {
    const plan = this.plan();
    return plan && planReport(plan);
  });
  protected readonly ready = computed(() => Boolean(this.plan()?.city.trim() && this.plan()?.sets.length));
  protected readonly dates = computed(() => {
    const plan = this.plan();
    if (!plan) return '';
    const format = new Intl.DateTimeFormat(this.i18n.locale() === 'en' ? 'en-GB' : 'ro-RO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    const day = (iso: string) => format.format(new Date(`${iso}T12:00Z`)).replaceAll('.', '');
    const days = this.report()?.days ?? 1;
    return days > 1 ? `${day(plan.startDate)} – ${day(addDays(plan.startDate, days - 1))}` : day(plan.startDate);
  });
  protected readonly abs = Math.abs;
  protected readonly thinking = signal(false);
  protected readonly saving = signal(false);
  protected readonly busy = computed(() => this.thinking() || this.saving());
  protected readonly dirty = signal(false);
  protected readonly aiMessage = signal('');
  protected readonly message = signal('');
  protected readonly names = computed<ArtistNames>(() => Object.fromEntries([
    ...this.artists().map(({ id, name }) => [id, name]),
    ...(this.plan()?.performers ?? []).map(({ id, name }) => [id, name]),
  ]));

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly brief = viewChild<ElementRef<HTMLTextAreaElement>>('brief');

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.ui().title} · Yey or Ney`));
    // Fereastra acoperă pagina: cât e deschisă, pagina de dedesubt nu derulează, iar la deschidere pornește curat.
    // Analiza se recalculează la 0,6 s după ultima schimbare; răspunsul unei cereri depășite e ignorat.
    effect((onCleanup) => {
      const plan = this.plan();
      if (!this.open() || !plan) return void untracked(() => this.insights.set(null));
      // Un rând abia început (fără nume) nu are voie să oprească analiza.
      const draft = {
        ...plan, title: plan.title.trim() || '-',
        budget: plan.budget.map((cost) => ({ ...cost, label: cost.label.trim() || '-' })),
        ...(plan.tickets && { tickets: plan.tickets.map((ticket) => ({ ...ticket, name: ticket.name.trim() || '-' })) }),
      };
      delete draft.chat;
      let live = true;
      const timer = setTimeout(() => {
        firstValueFrom(this.http.post<InsightsData>('/api/organizer/insights', draft)).then(
          (data) => live && this.insights.set(data),
          () => undefined,
        );
      }, 600);
      onCleanup(() => { live = false; clearTimeout(timer); });
    });
    const body = inject(DOCUMENT).body;
    effect((onCleanup) => {
      if (!this.open()) return;
      untracked(() => {
        this.dirty.set(false);
        // O ciornă făcută de mână se redeschide ca formular; una făcută cu asistentul, cu discuția ei.
        const draft = this.draft();
        this.manual.set(!!draft && !draft.chat?.length);
        this.message.set('');
        this.aiMessage.set('');
      });
      body.style.overflow = 'hidden';
      onCleanup(() => body.style.removeProperty('overflow'));
    });
  }

  protected readonly photoMessage = signal('');
  protected readonly photoUrl = computed(() => {
    const [id, photo] = [this.savedId(), this.plan()?.photo];
    return id && photo ? `/api/organizer/draft-photos/${id}?v=${photo}` : null;
  });
  /** Ce cere publicarea, bifat pe măsură ce planul se completează; imaginea e opțională. */
  protected readonly checks = computed(() => {
    const plan = this.plan();
    if (!plan) return [];
    const today = new Date().toISOString().slice(0, 10);
    return [
      { key: 'title', ok: !!plan.title.trim() },
      { key: 'place', ok: !!plan.city.trim() && !!placeOf(plan) },
      { key: 'date', ok: plan.startDate > today },
      { key: 'artists', ok: plan.sets.length > 0 },
      { key: 'tickets', ok: !!plan.free || ticketsOf(plan).length > 0 },
      { key: 'photo', ok: !!plan.photo },
    ];
  });

  /** Prețul de pornire, cum îl va vedea fanul: cel mai mic tip de bilet sau prețul unic; 0 la intrare liberă. */
  protected readonly shownPrice = computed(() => {
    const plan = this.plan();
    if (!plan || plan.free) return 0;
    return plan.tickets?.length ? Math.min(...plan.tickets.map((ticket) => ticket.price)) : plan.price;
  });
  /** Analiza planului, cerută serverului la scurt timp după fiecare schimbare. */
  protected readonly insights = signal<InsightsData | null>(null);

  protected suggestionText(one: Suggestion, names: Record<string, string>): string {
    const s = this.ui().sug;
    const n = (value: number) => this.i18n.count(value);
    switch (one.kind) {
      case 'no-artists': return s.noArtists;
      case 'add-artist': return s.addArtist(names[one.artistId] ?? one.artistId, n(one.gain));
      case 'drop-artist': return s.dropArtist(names[one.artistId] ?? one.artistId);
      case 'unknown-performers': return s.unknown(one.count);
      case 'city': return s.city(one.city, n(one.reach), n(one.here));
      case 'capacity-high': return s.capacityHigh(n(one.capacity), n(one.reach));
      case 'capacity-low': return s.capacityLow(n(one.capacity), n(one.reach));
      case 'promote': return s.promote(one.segment, n(one.reach));
      case 'loss': return s.loss(n(one.breakEven), n(one.capacity));
    }
  }

  /** Aplică sugestia direct în plan; omul vede schimbarea și o poate întoarce de mână. */
  protected applySuggestion(one: Suggestion) {
    const plan = this.plan();
    if (!plan) return;
    if (one.kind === 'add-artist') this.addSet(one.artistId);
    else if (one.kind === 'drop-artist') this.patch({ sets: plan.sets.filter((set) => set.artistId !== one.artistId) });
    else if (one.kind === 'city') this.patch({ city: one.city });
    else if (one.kind === 'capacity-high') this.patch({ capacity: Math.max(1, one.reach) });
  }

  protected readonly canPublish = computed(() => this.checks().every((item) => item.ok || item.key === 'photo'));

  protected toForm() {
    if (this.plan()) this.manual.set(true);
    else this.startEmpty();
  }

  /** Imaginea ține de ciorna salvată: un plan nou se salvează întâi, apoi primește imaginea. */
  protected async upload(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.photoMessage.set('');
    if (!this.savedId()) {
      if (!this.plan()?.title.trim()) return void this.photoMessage.set(this.ui().photoSaveFirst);
      await this.save();
      if (!this.savedId()) return void this.photoMessage.set(this.ui().photoSaveFirst);
    }
    this.saving.set(true);
    try {
      let image = await toJpeg(file, 1280);
      if (image.size > 480_000) image = await toJpeg(file, 900);
      const { photo } = await firstValueFrom(this.http.put<{ photo: string }>(
        `/api/organizer/drafts/${this.savedId()}/photo`, image, { headers: { 'Content-Type': 'image/jpeg' } },
      ));
      this.plan.update((plan) => plan && { ...plan, photo });
    } catch {
      this.photoMessage.set(this.ui().photoFailed);
    } finally {
      this.saving.set(false);
    }
  }

  protected async removePhoto() {
    this.saving.set(true);
    this.photoMessage.set('');
    try {
      await firstValueFrom(this.http.delete(`/api/organizer/drafts/${this.savedId()}/photo`));
      this.plan.update((plan) => {
        if (!plan) return plan;
        const next = { ...plan };
        delete next.photo;
        return next;
      });
    } catch {
      this.photoMessage.set(this.ui().photoFailed);
    } finally {
      this.saving.set(false);
    }
  }

  protected startEmpty() {
    const startDate = addDays(new Date().toISOString().slice(0, 10), 60);
    this.plan.set({
      title: '', description: '', city: '', venue: '', startDate, capacity: 500, price: 80, sets: [], budget: [], sponsors: [], tips: [],
    });
    this.manual.set(true);
  }

  /** Enter trimite; Shift+Enter trece pe rândul următor. */
  protected enter(event: Event) {
    if ((event as KeyboardEvent).shiftKey) return;
    event.preventDefault();
    void this.send(this.text());
  }

  /** O ia de la capăt: discuția și planul nesalvat dispar; ciorna salvată rămâne în panou. */
  protected reset() {
    if (this.busy() || !confirm(this.ui().resetConfirm)) return;
    this.chat.set([]);
    this.plan.set(null);
    this.savedId.set(null);
    this.manual.set(false);
    this.dirty.set(false);
    this.aiMessage.set('');
    this.message.set('');
    void this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  /** Trimite un mesaj scris sau unul dintre cele propuse. */
  protected async send(text: string) {
    const message = text.trim().slice(0, MAX_BRIEF);
    if (!message || this.busy()) return;
    const typed = this.text();
    this.text.set('');
    this.thinking.set(true);
    this.step.set(0);
    this.aiMessage.set('');
    this.chat.update((lines) => [...lines, { mine: true, text: message, blocks: [{ kind: 'p', parts: [{ text: message, bold: false }] }], steps: [] }]);
    this.scroll();
    // Pașii arată ce face serverul cu cererea; nu vin de la model.
    const ticking = setInterval(() => this.step.update((step) => Math.min(step + 1, this.ui().steps.length - 1)), 2500);
    try {
      const plan = this.plan();
      const built = await firstValueFrom(this.http.post<BuildData>('/api/organizer/build', { message, plan: plan?.title ? plan : undefined }));
      const moved = JSON.stringify(plan?.sets) !== JSON.stringify(built.draft.sets);
      const [search, update, times] = this.ui().steps;
      this.chat.update((lines) => [...lines, { mine: false, text: built.reply, blocks: replyBlocks(built.reply), steps: moved ? [search!, update!, times!] : [update!] }]);
      // Asistentul nu știe de hartă: incinta desenată rămâne.
      this.change(plan?.site ? { ...built.draft, site: plan.site } : built.draft);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? (error.error?.error as AiError | 'invalid' | 'overlap' | undefined) : undefined;
      const t = this.texts();
      this.aiMessage.set(
        code === 'invalid' || code === 'overlap' ? t.builder[code] : code ? (t.ai[code] ?? t.failed) : t.failed,
      );
      // Mesajul netrimis se întoarce în căsuță, ca să nu fie scris din nou.
      this.chat.update((lines) => lines.slice(0, -1));
      this.text.set(typed || message);
    } finally {
      clearInterval(ticking);
      this.thinking.set(false);
      this.scroll();
      this.brief()?.nativeElement.focus();
    }
  }

  /** După randare, ultimul mesaj e cel vizibil. */
  private scroll() {
    setTimeout(() => {
      const log = this.log()?.nativeElement;
      log?.scrollTo({ top: log.scrollHeight });
    });
  }

  protected whole(value: string) {
    return Math.max(0, Math.round(Number(value)) || 0);
  }

  protected setField({ key, type }: { key: Field; type: string }, input: HTMLInputElement) {
    this.patch({ [key]: type === 'number' ? this.whole(input.value) : input.value });
  }

  /** Ultima zi nu poate fi înaintea primei; egală cu ea înseamnă eveniment de o zi. */
  protected setEnd(day: string) {
    const plan = this.plan();
    if (!plan) return;
    const many = day > plan.startDate;
    // La un eveniment de o zi nu au sens biletele „de o zi” sau „de weekend”.
    this.patch({ endDate: many ? day : '', ...(!many && plan.tickets && { tickets: plan.tickets.map((ticket) => ({ ...ticket, kind: 'pass' as const })) }) });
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
  /** Intrarea liberă scoate tipurile de bilet cu preț; capacitatea rămâne numărul de locuri. */
  protected setFree(free: boolean) {
    const plan = this.plan();
    if (!plan) return;
    const next = { ...plan };
    delete next.free;
    if (free) delete next.tickets;
    this.change(free ? { ...next, free: true } : next);
  }

  /** Un participant care nu e în catalog: îl ținem în plan, cu un id al lui, și îi facem un set. */
  protected addPerformer(raw: string) {
    const plan = this.plan();
    const name = raw.trim().slice(0, DRAFT_LIMITS.performer);
    if (!plan || !name || plan.sets.length >= DRAFT_LIMITS.sets) return;
    const listed = this.artists().find((one) => one.name.toLowerCase() === name.toLowerCase());
    if (listed) return this.addSet(listed.id);
    const mine = plan.performers ?? [];
    const same = mine.find((one) => one.name.toLowerCase() === name.toLowerCase());
    if (!same && mine.length >= DRAFT_LIMITS.performers) return;
    const id = same?.id ?? `x-${Math.random().toString(36).slice(2, 10).padEnd(6, '0')}`;
    if (!same) this.patch({ performers: [...mine, { id, name }] });
    this.addSet(id);
  }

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

  protected readonly kinds = TICKET_KINDS;
  protected readonly pub = organizerPanelTexts();
  /** Adresa evenimentului public, dacă ciorna deschisă a fost publicată. */
  protected readonly publishedSlug = linkedSignal(() => this.organizer().drafts.find((one) => one.id === this.draft()?.id)?.published ?? null);
  protected readonly ticketsTotal = computed(() => (this.plan()?.tickets ?? []).reduce((sum, ticket) => sum + ticket.capacity, 0));

  protected addTicket() {
    const tickets = this.plan()!.tickets ?? [];
    const plan = this.plan()!;
    this.patch({ tickets: [...tickets, { id: `t${Date.now().toString(36)}`, name: this.ui().ticketNew(tickets.length + 1), kind: 'pass', price: plan.price, capacity: Math.max(1, plan.capacity || 100) }] });
  }

  /** Treptele de preț propuse de asistent devin tipuri de bilet, cu capacitatea împărțită egal. */
  protected ticketsFromTiers() {
    const plan = this.plan()!;
    const tiers = plan.prices ?? [];
    const each = Math.max(1, Math.floor((plan.capacity || 100 * tiers.length) / tiers.length));
    this.patch({ tickets: tiers.map((tier, i) => ({ id: `t${i + 1}`, name: tier.label.slice(0, DRAFT_LIMITS.ticket), kind: 'pass' as const, price: tier.price, capacity: each })) });
  }

  protected patchTicket(id: string, changes: Partial<TicketPlan>) {
    this.patch({ tickets: this.plan()!.tickets!.map((ticket) => (ticket.id === id ? { ...ticket, ...changes } : ticket)) });
  }

  protected removeTicket(id: string) {
    this.patch({ tickets: this.plan()!.tickets!.filter((ticket) => ticket.id !== id) });
  }

  protected publish() {
    if (this.dirty()) return void this.message.set(this.pub().publish.saveFirst);
    return this.publishOne(this.savedId()!, this.plan()!.title);
  }

  /** Închide fereastra; planul nesalvat se pierde doar cu acordul organizatorului. */
  protected close() {
    if (this.dirty() && !confirm(this.ui().closeConfirm)) return;
    void this.router.navigate(['/organizator/constructor']);
  }

  protected async removeDraft(one: OrganizerData['drafts'][number]) {
    if (!confirm(this.texts().panel.confirm(one.title))) return;
    this.saving.set(true);
    this.message.set('');
    try {
      await firstValueFrom(this.http.delete(`/api/organizer/drafts/${one.id}`));
      this.saved.update((list) => list.filter((draft) => draft.id !== one.id));
    } catch {
      this.message.set(this.texts().failed);
    } finally {
      this.saving.set(false);
    }
  }

  protected async publishOne(id: string, title: string) {
    const t = this.pub().publish;
    if (!confirm(t.confirm(title))) return;
    this.saving.set(true);
    this.message.set('');
    try {
      const { slug } = await firstValueFrom(this.http.post<{ slug: string }>(`/api/organizer/drafts/${id}/publish`, {}));
      this.publishedSlug.set(slug);
      await this.router.navigate(['/evenimente', slug]);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? (error.error?.error as string | undefined) : undefined;
      this.message.set((code && t.errors[code]) || this.texts().failed);
    } finally {
      this.saving.set(false);
    }
  }

  protected addCost() {
    const budget = this.plan()!.budget;
    this.patch({ budget: [...budget, { label: this.ui().costNew(budget.length + 1), amount: 0 }] });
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
      if (id) await firstValueFrom(this.http.put(`/api/organizer/drafts/${id}`, this.content()));
      else {
        const saved = await firstValueFrom(this.http.post<{ id: string }>('/api/organizer/drafts', this.content()));
        this.savedId.set(saved.id);
      }
      this.dirty.set(false);
      this.message.set(t.builder.saved);
      const { title, city, venue, startDate, sets, price } = this.plan()!;
      const photo = this.photoUrl();
      const now = this.savedId()!;
      this.saved.update((list) => [{
        id: now, title, city, venue, startDate, sets: sets.length, price, ...(photo && { photo }),
        ...(this.publishedSlug() && { published: this.publishedSlug()! }),
      }, ...list.filter((one) => one.id !== now)]);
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
