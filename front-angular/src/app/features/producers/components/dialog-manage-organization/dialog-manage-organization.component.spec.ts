import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DialogManageOrganizationComponent } from './dialog-manage-organization.component';

describe('DialogManageOrganizationComponent', () => {
  let component: DialogManageOrganizationComponent;
  let fixture: ComponentFixture<DialogManageOrganizationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogManageOrganizationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DialogManageOrganizationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
