import { ConflictException } from '@common/exceptions/conflict.exception';
import { NotFoundException } from '@common/exceptions/not-found.exception';
import { ValidationException } from '@common/exceptions/validation.exception';
import { User } from '@modules/access-control/users/user.entity';
import { RoleEnum } from '@modules/access-control/roles/role.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes, randomUUID } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import { ActivateLegalRepresentativeDto } from './dtos/activate-legal-representative.dto';
import { UpsertLegalRepresentativeDto } from './dtos/upsert-legal-representative.dto';
import { LegalRepresentativeActivation } from './entities/legal-representative-activation.entity';
import { LegalRepresentative } from './entities/legal-representative.entity';
import { ActivationTokenService } from './services/activation-token.service';

@Injectable()
export class LegalRepresentativeService {
  constructor(
    @InjectRepository(LegalRepresentative)
    private readonly representativeRepository: Repository<LegalRepresentative>,
    @InjectRepository(LegalRepresentativeActivation)
    private readonly activationRepository: Repository<LegalRepresentativeActivation>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly tokenService: ActivationTokenService,
  ) {}

  async saveProfile(
    companyId: string,
    actorId: string,
    dto: UpsertLegalRepresentativeDto,
  ) {
    const existing = await this.representativeRepository.findOne({
      where: { companyId },
      relations: ['user'],
    });
    const emailOwner = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (emailOwner && emailOwner.id !== existing?.userId) {
      throw new ConflictException('El correo ya pertenece a otro usuario.', [
        { field: 'email', message: 'Usa un correo que no esté registrado.' },
      ]);
    }

    const generated = this.tokenService.generate();
    const result = await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const representatives = manager.getRepository(LegalRepresentative);
      const activations = manager.getRepository(LegalRepresentativeActivation);
      const user = existing?.user ?? users.create({ id: randomUUID() });

      Object.assign(user, {
        companyId,
        email: dto.email,
        firstName: dto.first_name,
        lastName: dto.last_name,
        roleId: RoleEnum.LEGAL_REPRESENTATIVE,
        isActive: existing?.user.isActive ?? false,
      });
      if (!existing) {
        user.password = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
      }
      await users.save(user);

      const representative =
        existing ?? representatives.create({ id: randomUUID() });
      Object.assign(representative, {
        companyId,
        userId: user.id,
        documentType: dto.document_type,
        documentNumber: dto.document_number,
        jobTitle: dto.job_title,
        updatedBy: actorId,
      });
      await representatives.save(representative);

      if (!user.isActive) {
        await activations.update(
          { representativeId: representative.id, usedAt: IsNull() },
          { expiresAt: new Date() },
        );
        await activations.save(
          activations.create({
            id: randomUUID(),
            companyId,
            representativeId: representative.id,
            userId: user.id,
            tokenHash: generated.tokenHash,
            expiresAt: generated.expiresAt,
            usedAt: null,
            createdBy: actorId,
          }),
        );
      }

      return { representative, user };
    });

    return {
      representative: this.toResponse(result.representative, result.user),
      activation: result.user.isActive
        ? null
        : {
            token: generated.token,
            expires_at: generated.expiresAt.toISOString(),
          },
    };
  }

  async regenerateActivation(companyId: string, actorId: string) {
    const representative = await this.representativeRepository.findOne({
      where: { companyId },
      relations: ['user'],
    });
    if (!representative) this.throwInvalidActivation();
    if (representative.user.isActive) {
      throw new ValidationException([
        { field: 'representative', message: 'La cuenta ya está activa.' },
      ]);
    }

    const generated = this.tokenService.generate();
    await this.dataSource.transaction(async (manager) => {
      const activations = manager.getRepository(LegalRepresentativeActivation);
      await activations.update(
        { representativeId: representative.id, usedAt: IsNull() },
        { expiresAt: new Date() },
      );
      await activations.save(
        activations.create({
          id: randomUUID(),
          companyId,
          representativeId: representative.id,
          userId: representative.userId,
          tokenHash: generated.tokenHash,
          expiresAt: generated.expiresAt,
          usedAt: null,
          createdBy: actorId,
        }),
      );
    });

    return {
      token: generated.token,
      expires_at: generated.expiresAt.toISOString(),
    };
  }

  async previewActivation(token: string) {
    const activation = await this.findUsableActivation(token);
    return {
      representative_name:
        `${activation.user.firstName} ${activation.user.lastName}`.trim(),
      company_name: activation.company.name,
      email: activation.user.email,
      expires_at: activation.expiresAt.toISOString(),
    };
  }

  async activate(dto: ActivateLegalRepresentativeDto): Promise<void> {
    if (dto.password !== dto.password_confirmation) {
      throw new ValidationException([
        {
          field: 'password_confirmation',
          message: 'Las contraseñas no coinciden.',
        },
      ]);
    }
    const activation = await this.findUsableActivation(dto.token);
    const password = await bcrypt.hash(dto.password, 10);

    await this.dataSource.transaction(async (manager) => {
      const activations = manager.getRepository(LegalRepresentativeActivation);
      const current = await activations.findOne({
        where: { id: activation.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !current ||
        !this.tokenService.isUsable(current.expiresAt, current.usedAt)
      ) {
        this.throwInvalidActivation();
      }
      await manager
        .getRepository(User)
        .update(
          { id: activation.userId, companyId: activation.companyId },
          { password, isActive: true },
        );
      current.usedAt = new Date();
      await activations.save(current);
    });
  }

  private async findUsableActivation(
    token: string,
  ): Promise<LegalRepresentativeActivation> {
    const activation = await this.activationRepository.findOne({
      where: { tokenHash: this.tokenService.hash(token) },
      relations: ['user', 'company'],
    });
    if (
      !activation ||
      !this.tokenService.isUsable(activation.expiresAt, activation.usedAt)
    ) {
      this.throwInvalidActivation();
    }
    return activation;
  }

  private toResponse(representative: LegalRepresentative, user: User) {
    return {
      id: representative.id,
      first_name: user.firstName,
      last_name: user.lastName,
      email: user.email,
      document_type: representative.documentType,
      document_number: representative.documentNumber,
      job_title: representative.jobTitle,
      access_status: user.isActive ? 'active' : 'pending_activation',
    };
  }

  private throwInvalidActivation(): never {
    throw new NotFoundException([
      {
        field: 'token',
        message: 'El enlace de activación no existe, ya fue usado o venció.',
      },
    ]);
  }
}
