import { ComponentFixture, TestBed } from '@angular/core/testing'

import { DialogManageUserComponent } from './dialog-manage-user.component'

describe('DialogManageUserComponent', () => {
  let component: DialogManageUserComponent
  let fixture: ComponentFixture<DialogManageUserComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogManageUserComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(DialogManageUserComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})
