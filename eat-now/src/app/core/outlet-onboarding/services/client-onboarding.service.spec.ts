import { ClientOnboardingService } from './client-onboarding.service';

describe('ClientOnboardingService', () => {
  it('sends the accepted acknowledgement version with the request', () => {
    const request = ClientOnboardingService.prototype.buildOnboardingRequest(
      {}, {}, { termsAccepted: true, acknowledgementVersion: 2 });
    expect(request.requestObject.acknowledgementVersion).toBe(2);
  });
});
