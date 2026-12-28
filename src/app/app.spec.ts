import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates the root application shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the Postyard console header', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Postyard');
    expect(element.textContent).toContain('Dispatch & Worker Observability Console');
  });

  it('toggles between light and dark themes, updates document attribute, and persists preference', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const toggle = element.querySelector<HTMLButtonElement>('.py-theme-toggle');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(toggle?.getAttribute('aria-pressed')).toBe('false');

    toggle?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(toggle?.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('postyard:theme')).toBe('dark');

    const restored = TestBed.createComponent(App);
    expect(restored.componentInstance.theme()).toBe('dark');

    toggle?.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('postyard:theme')).toBe('light');
  });
});
