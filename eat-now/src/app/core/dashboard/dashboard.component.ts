// dashboard.component.ts
import { Component, OnInit } from '@angular/core';
import { ChartConfiguration, ChartData } from 'chart.js';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  userName = 'Lokesh Kumar';
  currentDate = new Date();

  // Status Cards (Hostel Context)
  applicationStatus = [
    {
      title: 'Approved',
      value: '3590 Cards',
      icon: 'bi-check-lg',
      color: '#ffffff',
      iconBg: 'var(--color-secondary-500)',
      bgColor: 'var(--status-success-bg)'
    },
    {
      title: 'In Progress',
      value: '32 Cards',
      icon: 'bi-hourglass-bottom',
      color: '#ffffff',
      iconBg: 'var(--color-primary-400)',
      bgColor: 'var(--status-info-bg)'
    },
    {
      title: 'Rejected',
      value: '05 Cards',
      icon: 'bi-archive',
      color: '#ffffff',
      iconBg: 'var(--status-error-color)',
      bgColor: 'var(--status-error-bg)'
    },
    {
      title: 'Total',
      value: '3652 Cards',
      icon: 'bi-grid-fill',
      color: '#ffffff',
      iconBg: 'var(--color-primary-600)',
      bgColor: 'var(--color-primary-50)'
    }
  ];

  // Service Requests (Table)
  onDemandProducts = [
    { name: 'Laundry Service', type: 'Cleaning', scheme: 'Weekly', status: 'Active' },
    { name: 'AC Maintenance', type: 'Repair', scheme: 'Urgent', status: 'Active' },
    { name: 'Evening Meals', type: 'Food', scheme: 'Monthly', status: 'Blocked' },
    { name: 'Gym Membership', type: 'Health', scheme: 'Premium', status: 'Active' },
    { name: 'High-Speed Wi-Fi', type: 'Utility', scheme: 'Standard', status: 'Active' }
  ];

  // Recent Transactions (Bottom Table)
  recentTransactions = [
    { name: 'Arjun Kumar', type: 'Rent Payment', scheme: 'UPI', status: 'Success', amount: '₹12,000' },
    { name: 'Sreya Singh', type: 'Amenity Fee', scheme: 'Card', status: 'Success', amount: '₹1,500' },
    { name: 'John Doe', type: 'Refund', scheme: 'Bank Transfer', status: 'Pending', amount: '₹2,000' },
    { name: 'Ananya Rao', type: 'Security Deposit', scheme: 'Cash', status: 'Success', amount: '₹5,000' }
  ];

  // ========================================
  // TOTAL RESIDENTS SPARKLINE (Line Chart)
  // ========================================
  issuedCardsChartType = 'line' as const;
  issuedCardsChartData: ChartData<'line'> = {
    labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
    datasets: [
      {
        data: [20, 45, 30, 60, 40, 70, 45, 80, 50, 90, 65, 85],
        borderColor: '#0E9177',
        backgroundColor: 'rgba(14, 145, 119, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 0,
        borderWidth: 2
      }
    ]
  };

  issuedCardsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } }
  };

  // ========================================
  // REVENUE OVERVIEW DONUT
  // ========================================
  overviewChartType = 'doughnut' as const;
  overviewChartData: ChartData<'doughnut'> = {
    labels: ['Full Paid', 'Partial', 'Overdue'],
    datasets: [{
      data: [86, 44, 12],
      backgroundColor: ['#0E9177', '#002B61', '#E11D48'],
      borderWidth: 0,
      hoverOffset: 4
    }]
  };

  overviewChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '75%',
    plugins: { legend: { display: false } }
  };

  // ========================================
  // MONTHLY OCCUPANCY ANALYSIS (Stacked Bar)
  // ========================================
  projectStatsChartType = 'bar' as const;
  projectStatsChartData: ChartData<'bar'> = {
    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'],
    datasets: [
      {
        label: 'Vacant',
        data: [12, 10, 8, 15, 10, 12, 11, 14],
        backgroundColor: '#E11D48',
        borderRadius: 4,
        barThickness: 10
      },
      {
        label: 'Occupied',
        data: [50, 60, 45, 55, 40, 50, 48, 52],
        backgroundColor: '#0E9177',
        borderRadius: 4,
        barThickness: 10
      },
      {
        label: 'In Maintenance',
        data: [40, 30, 35, 25, 30, 35, 32, 28],
        backgroundColor: '#002B61',
        borderRadius: 4,
        barThickness: 10
      }
    ]
  };

  projectStatsChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { usePointStyle: true, font: { size: 10 } }
      }
    },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, grid: { color: '#f3f4f6' }, beginAtZero: true }
    }
  };

  // ========================================
  // MONTHLY REPORTS (Area Chart)
  // ========================================
  reportsChartType = 'line' as const;
  reportsChartData: ChartData<'line'> = {
    labels: ['1st', '5th', '10th', '15th', '20th', '25th', '30th'],
    datasets: [
      {
        label: 'Revenue',
        data: [30, 45, 35, 60, 50, 80, 75],
        borderColor: '#0E9177',
        backgroundColor: 'rgba(14, 145, 119, 0.1)',
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointBackgroundColor: '#0E9177'
      }
    ]
  };

  reportsChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { grid: { color: '#f3f4f6' } }
    }
  };

  greeting = 'Good day';

  constructor() { }

  ngOnInit(): void {
    this.setGreeting();
    // Update every minute for time and greeting consistency
    setInterval(() => {
      this.currentDate = new Date();
      this.setGreeting();
    }, 60000);
  }

  private setGreeting(): void {
    const hour = this.currentDate.getHours();
    if (hour >= 5 && hour < 12) {
      this.greeting = 'Good morning';
    } else if (hour >= 12 && hour < 17) {
      this.greeting = 'Good afternoon';
    } else if (hour >= 17 && hour < 21) {
      this.greeting = 'Good evening';
    } else {
      this.greeting = 'Good night';
    }
  }

  trackByIndex(index: number): number {
    return index;
  }
}