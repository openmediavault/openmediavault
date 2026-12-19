import { TestBed } from '@angular/core/testing';

import { LocaleService } from '~/app/shared/services/locale.service';

describe('LocaleService', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  it('should be created', () => {
    const service: LocaleService = TestBed.inject(LocaleService);
    expect(service).toBeTruthy();
  });

  it('should return a collator with natural sort order', () => {
    const collator = LocaleService.getCollator();
    expect(['disk10', 'disk2', 'b', 'A'].sort(collator.compare)).toEqual([
      'A',
      'b',
      'disk2',
      'disk10'
    ]);
  });

  it('should allow to override the collator options', () => {
    const collator = LocaleService.getCollator({ numeric: false });
    expect(['disk10', 'disk2'].sort(collator.compare)).toEqual(['disk10', 'disk2']);
  });
});
