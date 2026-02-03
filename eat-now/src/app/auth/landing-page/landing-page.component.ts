import { Component } from '@angular/core';

@Component({
  selector: 'app-landing-page',
  templateUrl: './landing-page.component.html',
  styleUrls: ['./landing-page.component.scss']
})
export class LandingPageComponent {
  navLinks = [
    { label: 'Products', route: '#' },
    { label: 'Solutions', route: '#' },
    { label: 'Pricing', route: '#pricing' },
    { label: 'Resources', route: '#' }
  ];

  features = [
    {
      title: 'Digital Onboarding',
      desc: 'Seamlessly onboard clients, staff, and tenants with digital document collection and automated ID verification.',
      icon: '👤'
    },
    {
      title: 'Smart Inventory',
      desc: 'Track every asset from furniture to consumables. Get automated alerts for low stock and maintenance needs.',
      icon: '📦'
    },
    {
      title: 'Financial Engine',
      desc: 'Automated rent collection, expense tracking, and real-time financial reporting for your entire portfolio.',
      icon: '💰'
    }
  ];

  pricingPlans = [
    {
      name: 'Basic',
      price: '$99',
      period: 'per month',
      description: 'Ideal for single property owners starting their digital journey.',
      features: [
        'Up to 50 beds management',
        'Basic tenant onboarding',
        'Rent collection tracking',
        'Maintenance ticketing (Email only)',
        'Standard support'
      ],
      buttonText: 'Start with Basic',
      isPopular: false
    },
    {
      name: 'Standard',
      price: '$249',
      period: 'per month',
      description: 'Perfect for growing businesses with multiple properties.',
      features: [
        'Up to 250 beds management',
        'Full digital document storage',
        'Automated late fee engine',
        'Inventory & Asset tracking',
        'Priority email support',
        'Tenant Mobile App access'
      ],
      buttonText: 'Go Standard',
      isPopular: true
    },
    {
      name: 'Premium',
      price: '$499',
      period: 'per month',
      description: 'Enterprise-grade features for large-scale operations.',
      features: [
        'Unlimited beds management',
        'Full API access & integrations',
        'Custom reporting & Analytics',
        'Smart Hostel Finder feature',
        '24/7 dedicated account manager',
        'White-labeled Tenant App'
      ],
      buttonText: 'Contact Sales',
      isPopular: false
    }
  ];

  companyFeatures = [
    {
      title: 'Tenant Experience App',
      description: 'Give your residents the power of digital payments, maintenance requests, and community announcements in their pocket. Our high-performance mobile app keeps tenants engaged and satisfied.',
      image: 'assets/images/tenant-app-mockup.png'
    },
    {
      title: 'Smart Hostel Finder',
      description: 'Enable prospective residents to find their perfect home with our AI-powered hostel discovery tool. Integrated maps, filters by amenities, and instant tour booking increase your occupancy naturally.',
      image: 'assets/images/hostel-finder-ui.png'
    }
  ];
}