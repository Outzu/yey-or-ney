import {
  HttpBackend,
  HttpErrorResponse,
  type HttpEvent,
  type HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import {
  type ApplicationConfig,
  Injectable,
  REQUEST,
  inject,
  mergeApplicationConfig,
} from '@angular/core';
import { RenderMode, provideServerRendering, withRoutes } from '@angular/ssr';
import { type Observable, from, map } from 'rxjs';
import { handleGet } from '@/server/api';
import { appConfig } from './app.config';

/** La randarea pe server, cererile către /api se rezolvă direct, în același proces. */
@Injectable()
class InProcessBackend implements HttpBackend {
  private readonly cookies = inject(REQUEST, { optional: true })?.headers.get('cookie') ?? '';

  handle(request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const url = request.urlWithParams;
    return from(handleGet(new URL(url, 'http://localhost').pathname, this.cookies)).pipe(
      map((result) => {
        if (result.status !== 200) throw new HttpErrorResponse({ status: result.status, url });
        return new HttpResponse({ status: 200, body: result.body, url });
      }),
    );
  }
}

export const config = mergeApplicationConfig(appConfig, {
  providers: [
    provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Server }])),
    { provide: HttpBackend, useClass: InProcessBackend },
  ],
} satisfies ApplicationConfig);
