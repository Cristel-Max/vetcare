import { Component } from '@angular/core';

@Component({ 
    selector: 'vc-root', 
    template: '<router-outlet></router-outlet><vc-action-feedback></vc-action-feedback>' 
})
export class AppComponent {}
