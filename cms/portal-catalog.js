/* Source row numbers refer to Stage & Statuses. Page assignments are review defaults. */
window.KranePortalCatalog = {
  "roles": {
    "Super Admin": {
      "phase": "1",
      "permissions": [
        "operations-refunds",
        "users-roles",
        "content-pricing",
        "settings",
        "approvals",
        "reports"
      ],
      "pages": [
        "cases",
        "fulfilment",
        "users",
        "content",
        "pricing",
        "coupons",
        "config",
        "sysmap",
        "service",
        "logistics",
        "privacy",
        "finance",
        "reports",
        "approvals",
        "governance"
      ]
    },
    "Admin": {
      "phase": "1",
      "permissions": [
        "operations-refunds",
        "support"
      ],
      "pages": [
        "cases",
        "fulfilment",
        "service",
        "logistics",
        "privacy"
      ]
    },
    "Super Doctor": {
      "phase": "1",
      "permissions": [
        "quality",
        "clinical-records"
      ],
      "pages": [
        "quality"
      ]
    },
    "Doctor": {
      "phase": "1",
      "permissions": [
        "assigned-cases",
        "clinical-records"
      ],
      "pages": [
        "dashboard"
      ]
    },
    "Accountant": {
      "phase": "1",
      "permissions": [
        "finance",
        "reports"
      ],
      "pages": [
        "finance",
        "reports"
      ]
    },
    "Management": {
      "phase": "1",
      "permissions": [
        "reports"
      ],
      "pages": [
        "reports"
      ]
    },
    "Content Editor": {
      "phase": "2",
      "permissions": [
        "editor"
      ],
      "pages": [
        "content"
      ]
    },
    "Promotion Manager": {
      "phase": "2",
      "permissions": [
        "promotions"
      ],
      "pages": [
        "coupons"
      ]
    }
  },
  "fields": {
    "Consultation Status": [
      {
        "row": 2,
        "key": "1",
        "th": "กรอกแบบฟอร์ม",
        "en": "Filling Intake"
      },
      {
        "row": 3,
        "key": "2",
        "th": "ระบบคัดกรองออก",
        "en": "Screened Out"
      },
      {
        "row": 4,
        "key": "3",
        "th": "รอแพทย์รับเคส",
        "en": "Awaiting Doctor"
      },
      {
        "row": 5,
        "key": "4",
        "th": "นัดหมายแล้ว",
        "en": "Booked"
      },
      {
        "row": 6,
        "key": "5",
        "th": "รอเข้าห้องตรวจ",
        "en": "Waiting Room"
      },
      {
        "row": 7,
        "key": "6",
        "th": "กำลังปรึกษา",
        "en": "In Consultation"
      },
      {
        "row": 8,
        "key": "7",
        "th": "ปรึกษาสำเร็จ",
        "en": "Completed"
      },
      {
        "row": 9,
        "key": "8",
        "th": "ปรึกษาไม่สำเร็จ",
        "en": "Unsuccessful"
      }
    ],
    "Consultation Failure Reason": [
      {
        "row": 10,
        "key": "8.1",
        "th": "ผู้ป่วยไม่เข้าพบ",
        "en": "Patient No-show"
      },
      {
        "row": 11,
        "key": "8.2",
        "th": "แพทย์ไม่ได้เข้าพบ",
        "en": "Doctor No-show"
      },
      {
        "row": 12,
        "key": "8.3",
        "th": "ยกเลิกนัด",
        "en": "Appointment Cancelled"
      },
      {
        "row": 13,
        "key": "8.4",
        "th": "ระบบขัดข้อง",
        "en": "System Error"
      },
      {
        "row": 14,
        "key": "8.5",
        "th": "สัญญาณอินเทอร์เน็ตผู้ป่วยไม่เสถียร",
        "en": "Patient Connection Lost"
      },
      {
        "row": 15,
        "key": "8.6",
        "th": "สัญญาณอินเทอร์เน็ตแพทย์ไม่เสถียร",
        "en": "Doctor Connection Lost"
      }
    ],
    "Consultation Type": [
      {
        "row": 16,
        "key": "1",
        "th": "เคสใหม่",
        "en": "New Case"
      },
      {
        "row": 17,
        "key": "2",
        "th": "นัดติดตาม",
        "en": "Follow Up"
      }
    ],
    "Appointment Type": [
      {
        "row": 18,
        "key": "1",
        "th": "ทันที",
        "en": "Instant Booking"
      },
      {
        "row": 19,
        "key": "2",
        "th": "นัดล่วงหน้า",
        "en": "Scheduled Booking"
      }
    ],
    "Health Program": [
      {
        "row": 20,
        "key": "1",
        "th": "ปรึกษาสุขภาพทั่วไป",
        "en": "General Consultation "
      },
      {
        "row": 21,
        "key": "2",
        "th": "re:body",
        "en": "re:body"
      },
      {
        "row": 22,
        "key": "3",
        "th": "re:hair",
        "en": "re:hair"
      },
      {
        "row": 23,
        "key": "4",
        "th": "re:flow",
        "en": "re:flow"
      }
    ],
    "Consultation Channel": [
      {
        "row": 24,
        "key": "1",
        "th": "วีดีโอและแชท",
        "en": "Video and Chat"
      }
    ],
    "Duty Status": [
      {
        "row": 25,
        "key": "1",
        "th": "Available",
        "en": "Available"
      },
      {
        "row": 26,
        "key": "2",
        "th": "Occupied",
        "en": "Occupied"
      },
      {
        "row": 27,
        "key": "3",
        "th": "On Break",
        "en": "On Break"
      },
      {
        "row": 28,
        "key": "4",
        "th": "Offline",
        "en": "Offline"
      }
    ],
    "Patients in Queue": [
      {
        "row": 29,
        "key": "2",
        "th": "มีผู้ป่วยรอคิว 1 คน",
        "en": "1 waiting"
      }
    ],
    "Order Source": [
      {
        "row": 30,
        "key": "1",
        "th": "Direct",
        "en": "Direct"
      },
      {
        "row": 31,
        "key": "2",
        "th": "Partner",
        "en": "Partner"
      }
    ],
    "Order Status": [
      {
        "row": 32,
        "key": "1",
        "th": "Key Order",
        "en": "Order Entry"
      },
      {
        "row": 33,
        "key": "2",
        "th": "เลือกสาขา",
        "en": "Select Branch"
      },
      {
        "row": 34,
        "key": "3",
        "th": "ยืนยันออเดอร์",
        "en": "Confirm Order"
      },
      {
        "row": 35,
        "key": "4",
        "th": "ชำระเงินเรียบร้อย",
        "en": "Payment Successful"
      },
      {
        "row": 36,
        "key": "5",
        "th": "สาขากำลังจัดของ",
        "en": "Picking  & Packing"
      },
      {
        "row": 37,
        "key": "6",
        "th": "จัดส่งกำลังเข้าไปรับของ",
        "en": "Rider dispatched"
      },
      {
        "row": 38,
        "key": "7",
        "th": "กำลังจัดส่ง",
        "en": "Out for delivery"
      },
      {
        "row": 39,
        "key": "8",
        "th": "จัดส่งสำเร็จ",
        "en": "Delivery Successful"
      },
      {
        "row": 40,
        "key": "9",
        "th": "CN โดยเจ้าหน้าที่",
        "en": "CN by staff"
      },
      {
        "row": 41,
        "key": "9.1",
        "th": "หมอสั่งยาผิด",
        "en": "Wrong Prescription"
      },
      {
        "row": 42,
        "key": "9.2",
        "th": "สาขาจัดของผิด",
        "en": "Wrong Items Packed"
      },
      {
        "row": 43,
        "key": "9.3",
        "th": "ติดต่อลูกค้าไม่ได้",
        "en": "Customer Unreachable"
      },
      {
        "row": 44,
        "key": "9.4",
        "th": "ลูกค้าไม่รับของ",
        "en": "Delivery Refused"
      }
    ],
    "Price Group": [
      {
        "row": 45,
        "key": "1",
        "th": "Krane's pricing",
        "en": "Krane Price"
      },
      {
        "row": 46,
        "key": "2",
        "th": "ราคาตามหน้าสาขา",
        "en": "Branch Price"
      }
    ],
    "Server Status": [
      {
        "row": 47,
        "key": "1",
        "th": "Inactive",
        "en": "Inactive"
      },
      {
        "row": 48,
        "key": "2",
        "th": "Available",
        "en": "Available"
      },
      {
        "row": 49,
        "key": "3",
        "th": "Occupied",
        "en": "Occupied"
      }
    ]
  }
};
