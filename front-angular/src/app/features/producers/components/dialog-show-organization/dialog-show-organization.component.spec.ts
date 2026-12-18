import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DialogShowOrganizationComponent } from './dialog-show-organization.component';

describe('DialogShowOrganizationComponent', () => {
  let component: DialogShowOrganizationComponent;
  let fixture: ComponentFixture<DialogShowOrganizationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogShowOrganizationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DialogShowOrganizationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
