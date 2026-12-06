import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';

import { ComponentsModule } from '~/app/core/components/components.module';
import { NavigationBarComponent } from '~/app/core/components/navigation-bar/navigation-bar.component';
import { NavigationConfigService } from '~/app/core/services/navigation-config.service';
import { TestingModule } from '~/app/testing.module';

describe('NavigationBarComponent', () => {
  let component: NavigationBarComponent;
  let fixture: ComponentFixture<NavigationBarComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ComponentsModule, TestingModule]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(NavigationBarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should search the menu path of pages', async () => {
    Object.assign(TestBed.inject(NavigationConfigService), {
      configs$: of([
        { path: 'dashboard', text: 'Dashboard', icon: 'dashboard', url: '/dashboard' },
        {
          path: 'storage',
          text: 'Storage',
          icon: 'nas',
          url: '/storage',
          children: [
            {
              path: 'storage.smart',
              text: 'S.M.A.R.T.',
              icon: 'foo',
              url: '/storage/smart',
              children: [
                {
                  path: 'storage.smart.tasks',
                  text: 'Scheduled Tasks',
                  url: '/storage/smart/tasks'
                }
              ]
            }
          ]
        }
      ])
    });
    component = TestBed.createComponent(NavigationBarComponent).componentInstance;
    component.search.setValue(' smart ');
    expect(await firstValueFrom(component.searchResults$)).toEqual([
      {
        text: 'Storage › S.M.A.R.T. › Scheduled Tasks',
        url: '/storage/smart/tasks'
      }
    ]);
    component.search.reset();
    expect(await firstValueFrom(component.searchResults$)).toEqual([]);
  });
});
