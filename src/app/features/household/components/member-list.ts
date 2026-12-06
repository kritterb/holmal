import { ChangeDetectorRef, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { HouseholdMembersStore } from '../household-members-store';

/**
 * Members of the household with a green dot for everyone who has the app open.
 * The current user can change their own display name right in the list.
 */
@Component({
  selector: 'app-member-list',
  imports: [TranslocoPipe],
  template: `
    <p class="text-sm font-medium">{{ 'members.heading' | transloco }}</p>
    <ul class="mt-1.5 space-y-1">
      @for (member of membersStore.membersWithStatus(); track member.userId) {
        <li class="flex min-h-9 items-center gap-2.5 text-[15px]">
          <span
            class="size-2.5 shrink-0 rounded-full"
            [class]="member.isOnline ? 'bg-success' : 'bg-ink-muted/40'"
            [attr.aria-label]="(member.isOnline ? 'members.online' : 'members.offline') | transloco"
            role="img"
          ></span>

          @if (member.isMe && isRenaming()) {
            <input
              #nameInput
              class="text-field h-9 flex-1 bg-canvas px-3"
              maxlength="40"
              enterkeyhint="done"
              autocomplete="given-name"
              [attr.aria-label]="'members.yourName' | transloco"
              [value]="member.displayName"
              (keydown.enter)="saveName(nameInput.value)"
              (keydown.escape)="isRenaming.set(false)"
              (blur)="saveName(nameInput.value)"
            />
          } @else {
            <span class="min-w-0 flex-1 truncate">
              {{ member.displayName }}
              @if (member.isMe) {
                <span class="text-ink-muted">{{ 'members.you' | transloco }}</span>
              }
            </span>
            @if (member.isMe) {
              <button
                type="button"
                class="text-button -mr-2 shrink-0 text-sm"
                (click)="startRenaming()"
              >
                {{ 'members.rename' | transloco }}
              </button>
            }
          }
        </li>
      }
    </ul>
  `,
})
export class MemberList {
  protected readonly membersStore = inject(HouseholdMembersStore);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly isRenaming = signal(false);

  protected startRenaming(): void {
    this.isRenaming.set(true);
    // iOS only opens the keyboard when focus() runs directly inside the tap.
    this.changeDetector.detectChanges();
    this.nameInput()?.nativeElement.select();
  }

  protected async saveName(newName: string): Promise<void> {
    if (!this.isRenaming()) {
      return; // Enter already saved; the following blur has nothing left to do.
    }
    this.isRenaming.set(false);
    await this.membersStore.changeMyDisplayName(newName);
  }
}
