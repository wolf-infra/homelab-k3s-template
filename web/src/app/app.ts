import { Component } from '@angular/core';

import { ConfiguratorPageComponent } from './features/configurator/pages/configurator-page/configurator-page';

// One page, no router: the configuration lives in the `?c=` query (share links).
@Component({
  selector: 'app-root',
  imports: [ConfiguratorPageComponent],
  template: `<app-configurator-page />`,
})
export class App {}
