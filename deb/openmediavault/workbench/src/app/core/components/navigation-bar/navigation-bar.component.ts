/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2026 Volker Theile
 *
 * OpenMediaVault is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * any later version.
 *
 * OpenMediaVault is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  ViewChild
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { combineLatest, map, Observable, startWith } from 'rxjs';

import {
  NavigationConfigService,
  NavigationMenuItem
} from '~/app/core/services/navigation-config.service';
import { translate } from '~/app/i18n.helper';
import { Icon } from '~/app/shared/enum/icon.enum';

type SearchResult = { text: string; url: string };

// Ignore dots, so that e.g. 'smart' finds 'S.M.A.R.T.'.
const normalize = (text: string): string => text.toLowerCase().replace(/\./g, '');

/**
 * Flatten the menu into its pages, e.g. 'Storage › S.M.A.R.T. › Scheduled Tasks'.
 */
const flatten = (items: NavigationMenuItem[], parents: string[] = []): SearchResult[] =>
  items.flatMap((item) => {
    const path = [...parents, translate(item.text)];
    if (item.children?.length > 0) {
      return flatten(item.children, path);
    }
    return item.url ? [{ text: path.join(' › '), url: item.url }] : [];
  });

@Component({
  selector: 'omv-navigation-bar',
  templateUrl: './navigation-bar.component.html',
  styleUrls: ['./navigation-bar.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class NavigationBarComponent {
  @ViewChild('searchInput', { static: true })
  private searchInput: ElementRef<HTMLInputElement>;

  public icon = Icon;
  public menuItems$: Observable<NavigationMenuItem[]>;
  public search = new FormControl('', { nonNullable: true });
  public searchResults$: Observable<SearchResult[]>;

  constructor(
    navigationConfig: NavigationConfigService,
    private router: Router
  ) {
    this.menuItems$ = navigationConfig.configs$;
    this.searchResults$ = combineLatest([
      navigationConfig.configs$.pipe(map((items) => flatten(items))),
      this.search.valueChanges.pipe(startWith(null))
    ]).pipe(
      map(([pages]) => {
        const query = normalize(this.search.value.trim());
        return query ? pages.filter((page) => normalize(page.text).includes(query)) : [];
      })
    );
  }

  /**
   * Focus the search field when '/' is pressed outside of an input field.
   */
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (
      event.key === '/' &&
      !target.isContentEditable &&
      !['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)
    ) {
      event.preventDefault();
      this.searchInput.nativeElement.focus();
    }
  }

  onSearchSelected(url: string): void {
    this.search.reset();
    // The autocomplete focuses the input again after this handler.
    this.router.navigateByUrl(url).finally(() => this.searchInput.nativeElement.blur());
  }
}
