import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DialogManageContactComponent } from './dialog-manage-contact.component';

describe('DialogManageContactComponent', () => {
  let component: DialogManageContactComponent;
  let fixture: ComponentFixture<DialogManageContactComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogManageContactComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DialogManageContactComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
