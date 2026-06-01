CREATE TABLE `alertThresholds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceId` int NOT NULL,
	`type` enum('low_feed','no_motion','high_temperature') NOT NULL,
	`threshold` int,
	`duration` int,
	`enabled` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alertThresholds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceId` int NOT NULL,
	`flockId` int,
	`type` enum('low_feed','no_motion','high_temperature','device_offline','custom') NOT NULL,
	`severity` enum('info','warning','critical') NOT NULL DEFAULT 'warning',
	`message` text,
	`status` enum('active','acknowledged','resolved') NOT NULL DEFAULT 'active',
	`triggeredAt` timestamp NOT NULL DEFAULT (now()),
	`acknowledgedAt` timestamp,
	`resolvedAt` timestamp,
	`acknowledgedBy` int,
	`resolvedBy` int,
	`resolveNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `devices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`deviceId` varchar(64) NOT NULL,
	`location` varchar(255),
	`status` enum('active','inactive','error') NOT NULL DEFAULT 'active',
	`lastHeartbeat` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `devices_id` PRIMARY KEY(`id`),
	CONSTRAINT `devices_deviceId_unique` UNIQUE(`deviceId`)
);
--> statement-breakpoint
CREATE TABLE `flocks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`deviceId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`birdCount` int,
	`startDate` date,
	`endDate` date,
	`status` enum('active','completed','archived') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `flocks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sensorReadings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deviceId` int NOT NULL,
	`motionLevel` int,
	`feedLevel` int,
	`temperature` decimal(5,2),
	`humidity` decimal(5,2),
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sensorReadings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `alertThresholds_deviceId_idx` ON `alertThresholds` (`deviceId`);--> statement-breakpoint
CREATE INDEX `alerts_deviceId_idx` ON `alerts` (`deviceId`);--> statement-breakpoint
CREATE INDEX `alerts_status_idx` ON `alerts` (`status`);--> statement-breakpoint
CREATE INDEX `alerts_triggeredAt_idx` ON `alerts` (`triggeredAt`);--> statement-breakpoint
CREATE INDEX `devices_userId_idx` ON `devices` (`userId`);--> statement-breakpoint
CREATE INDEX `flocks_userId_idx` ON `flocks` (`userId`);--> statement-breakpoint
CREATE INDEX `flocks_deviceId_idx` ON `flocks` (`deviceId`);--> statement-breakpoint
CREATE INDEX `sensorReadings_deviceId_timestamp_idx` ON `sensorReadings` (`deviceId`,`timestamp`);